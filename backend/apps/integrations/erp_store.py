"""The ERP inside Django (N-20): reads and the one write, straight from the core tables.

This module is the ERP "engine". Two front doors use it and nothing else touches the ERP tables:
  * the HTTP API under /api/v1/erp/ (apps/integrations/erp_views.py, for Boomi), and
  * the in-process provider of the ERP adapter (apps/integrations/erp.py, ERP_PROVIDER=django).

Bodies, query filters, status codes and error texts follow mock-erp/app/main.py + store.py
(docs/CONTRACTS.md section 5), so Boomi only has to change its base URL. Every function takes the
tenant id and filters by it: a row of another tenant is "not found", never an error that leaks it.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal

from django.core.management import call_command
from django.db import IntegrityError, transaction
from rest_framework.exceptions import APIException

from apps.audit import record
from apps.core.models import (
    AlternateSupplier,
    Approval,
    ErpChaosState,
    ErpIdempotencyKey,
    ErpRequestLog,
    Inventory,
    PurchaseOrder,
    PurchaseOrderLine,
    Recommendation,
    Shipment,
    Supplier,
)
from apps.tenants.models import Tenant

SUPPLIER_ID_RE = re.compile(r"^SUP-[0-9]+$")
PO_ID_RE = re.compile(r"^PO-[0-9]+$")
TENANT_ID_RE = re.compile(r"^TEN-[A-Z0-9]+$")
PO_STATUSES = ("OPEN", "RECEIVED", "CANCELLED")
CHANGE_FIELDS = ("expected_date", "supplier_id", "qty", "item_id")
REQUEST_LOG_MAX = 10_000
CHAOS_DEFAULT_DELAY = 35.0

_HTTP_STATUS = {
    "VALIDATION_ERROR": 400,
    "NOT_FOUND": 404,
    "CONFLICT": 409,
    "BUSINESS_RULE": 422,
}


class ErpApiError(APIException):
    """An ERP error with the CONTRACTS section 1 `code`; the HTTP status follows the code."""

    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(detail=message)
        self.code = code
        self.message = message
        self.status_code = _HTTP_STATUS[code]
        self.contract_details = details or {}

    def body(self, correlation_id) -> dict:
        return {
            "error": {
                "code": self.code,
                "message": self.message,
                "details": self.contract_details,
                "correlation_id": correlation_id,
            }
        }


# ---------------------------------------------------------------------------- formats


def _money(amount: Decimal, currency: str) -> dict:
    return {"amount": str(amount.quantize(Decimal("0.01"))), "currency": currency}


def _price(amount: Decimal, currency: str) -> dict:
    """Unit prices keep up to 4 decimals but never fewer than 2 ("75.60", "0.0125")."""
    text = str(amount.quantize(Decimal("0.0001")))
    whole, frac = text.split(".")
    frac = frac.rstrip("0").ljust(2, "0")
    return {"amount": f"{whole}.{frac}", "currency": currency}


def _number(value: Decimal):
    return int(value) if value == value.to_integral_value() else float(value)


def now_iso() -> str:
    return datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def _po_number(erp_id: str) -> int:
    return int(erp_id.split("-")[1])


# ---------------------------------------------------------------------------- serializers


def supplier_body(s: Supplier) -> dict:
    return {
        "supplier_id": s.erp_id,
        "tenant_id": s.tenant_id,
        "name": s.name,
        "tax_id": s.tax_id,
        "category": s.category,
        "city": s.city,
        "country": s.country,
        "status": s.status,
        "risk_level": s.risk_level,
        "on_time_delivery_pct": _number(s.on_time_delivery_pct),
        "quality_score": _number(s.quality_score),
        "capacity_per_week": s.capacity_per_week,
        "contact_email": s.contact_email,
        "disruption_history": s.disruption_history or [],
    }


def po_body(po: PurchaseOrder, lines=None, supplier_erp_id: str | None = None) -> dict:
    lines = list(po.lines.all()) if lines is None else lines
    body = {
        "po_id": po.erp_id,
        "tenant_id": po.tenant_id,
        "supplier_id": supplier_erp_id or po.supplier.erp_id,
        "order_date": po.order_date.isoformat(),
        "expected_date": po.expected_date.isoformat(),
        "status": po.status,
        "amount": _money(po.amount, po.currency),
        "lines": [
            {
                "line_no": ln.line_no,
                "item_id": ln.item_id,
                "item_name": ln.item_name,
                "qty": ln.qty,
                "due_date": ln.due_date.isoformat(),
                "unit_price": _price(ln.unit_price, po.currency),
            }
            for ln in sorted(lines, key=lambda ln: ln.line_no)
        ],
    }
    if po.split_from_po_id:
        body["split_from_po_id"] = po.split_from_po_id
    if po.last_change:
        body["last_change"] = po.last_change
    return body


def inventory_body(i: Inventory) -> dict:
    return {
        "tenant_id": i.tenant_id,
        "item_id": i.item_id,
        "item_name": i.item_name,
        "location_id": i.location_id,
        "on_hand": i.on_hand,
        "reserved": i.reserved,
        "safety_stock": i.safety_stock,
        "daily_demand": _number(i.daily_demand),
    }


def alternate_body(a: AlternateSupplier) -> dict:
    return {
        "tenant_id": a.tenant_id,
        "item_id": a.item_id,
        "supplier_id": a.supplier_erp_id,
        "qualified": a.qualified,
        "lead_time_days": a.lead_time_days,
        "unit_price": _price(a.unit_price, a.currency),
        "capacity": a.capacity,
    }


def shipment_body(s: Shipment) -> dict:
    departed = s.departed_at
    return {
        "shipment_id": s.erp_id,
        "tenant_id": s.tenant_id,
        "po_id": s.po.erp_id,
        "supplier_id": s.po.supplier.erp_id,
        "carrier": s.carrier,
        "status": s.status,
        "origin": s.origin,
        "destination_location_id": s.destination_location_id,
        "departed_at": None
        if departed is None
        else departed.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "eta": s.eta.isoformat(),
    }


def page(rows: list[dict]) -> dict:
    return {"count": len(rows), "results": rows}


# ---------------------------------------------------------------------------- reads


def check_tenant(tenant_id: str) -> Tenant:
    tenant = Tenant.objects.filter(pk=tenant_id).first()
    if tenant is None:
        raise ErpApiError("NOT_FOUND", f"unknown tenant {tenant_id}")
    return tenant


def get_supplier(tenant_id: str, supplier_id: str) -> dict:
    s = Supplier.objects.filter(tenant_id=tenant_id, erp_id=supplier_id).first()
    if s is None:
        raise ErpApiError(
            "NOT_FOUND", f"supplier {supplier_id} not found", {"supplier_id": supplier_id}
        )
    return supplier_body(s)


def _pos(tenant_id: str):
    return PurchaseOrder.objects.filter(tenant_id=tenant_id).select_related("supplier")


def list_pos(tenant_id: str, supplier_id=None, status=None) -> list[dict]:
    qs = _pos(tenant_id).prefetch_related("lines")
    if supplier_id is not None:
        qs = qs.filter(supplier__erp_id=supplier_id)
    if status is not None:
        qs = qs.filter(status=status)
    return [po_body(p) for p in sorted(qs, key=lambda p: _po_number(p.erp_id))]


def get_po(tenant_id: str, po_id: str) -> dict:
    po = _pos(tenant_id).prefetch_related("lines").filter(erp_id=po_id).first()
    if po is None:
        raise ErpApiError("NOT_FOUND", f"purchase order {po_id} not found", {"po_id": po_id})
    return po_body(po)


def list_inventory(tenant_id: str, item_id=None, location_id=None) -> list[dict]:
    qs = Inventory.objects.filter(tenant_id=tenant_id).order_by("id")
    if item_id is not None:
        qs = qs.filter(item_id=item_id)
    if location_id is not None:
        qs = qs.filter(location_id=location_id)
    return [inventory_body(i) for i in qs]


def list_alternates(tenant_id: str, item_id=None, qualified=None) -> list[dict]:
    qs = AlternateSupplier.objects.filter(tenant_id=tenant_id).order_by("id")
    if item_id is not None:
        qs = qs.filter(item_id=item_id)
    if qualified is not None:
        qs = qs.filter(qualified=qualified)
    return [alternate_body(a) for a in qs]


def list_shipments(tenant_id: str, po_id=None, status=None) -> list[dict]:
    qs = Shipment.objects.filter(tenant_id=tenant_id).select_related("po__supplier").order_by("id")
    if po_id is not None:
        qs = qs.filter(po__erp_id=po_id)
    if status is not None:
        qs = qs.filter(status=status)
    return [shipment_body(s) for s in qs]


# ---------------------------------------------------------------------------- write


@dataclass
class ApplyResult:
    status: int
    body: dict
    replayed: bool = False


def fingerprint(po_id: str, tenant_id: str, change: dict) -> str:
    body = {k: v for k, v in change.items() if v is not None}
    return hashlib.sha256(json.dumps([po_id, tenant_id, body], sort_keys=True).encode()).hexdigest()


def _alternate(tenant_id: str, item_id: str, supplier_id: str) -> AlternateSupplier:
    alt = AlternateSupplier.objects.filter(
        tenant_id=tenant_id, item_id=item_id, supplier_erp_id=supplier_id
    ).first()
    if alt is None:
        raise ErpApiError(
            "BUSINESS_RULE",
            f"{supplier_id} is not an alternate supplier for {item_id}",
            {"supplier_id": supplier_id, "item_id": item_id},
        )
    if not alt.qualified:
        raise ErpApiError(
            "BUSINESS_RULE",
            f"{supplier_id} is not qualified for {item_id}",
            {"supplier_id": supplier_id, "item_id": item_id},
        )
    return alt


def _next_po_id(tenant: Tenant) -> str:
    """Next free number above the tenant's POs, never equal to any tenant's PO id (as mock-erp)."""
    # Serialise the id allocation per tenant (two splits of different POs would pick the same id).
    Tenant.objects.select_for_update().filter(pk=tenant.pk).first()
    nums = [
        _po_number(e)
        for e in PurchaseOrder.objects.filter(tenant=tenant).values_list("erp_id", flat=True)
    ]
    n = max(nums) + 1
    while PurchaseOrder.objects.filter(erp_id=f"PO-{n}").exists():
        n += 1
    return f"PO-{n}"


def _check_approval(tenant: Tenant, po: PurchaseOrder, change: dict) -> Approval:
    """No ERP write without a recorded approval (CLAUDE.md s6): the approval must be an APPROVE
    of this tenant, its recommendation APPROVED and about this PO, and the change must be the one
    that was approved."""
    approval_id = change.get("approval_id")
    if not approval_id:
        raise ErpApiError(
            "BUSINESS_RULE",
            "approval_id is required: no ERP change without an approved recommendation",
            {"reason": "APPROVAL_REQUIRED"},
        )
    refusal = ErpApiError(
        "BUSINESS_RULE",
        "approval_id does not belong to an approved recommendation for this purchase order",
        {"reason": "APPROVAL_NOT_VALID"},
    )
    approval = (
        Approval.objects.select_related("recommendation")
        .filter(tenant=tenant, pk=approval_id, decision=Approval.Decision.APPROVE)
        .first()
    )
    if approval is None:
        raise refusal
    rec = approval.recommendation
    action = rec.proposed_action if isinstance(rec.proposed_action, dict) else {}
    if rec.status != Recommendation.Status.APPROVED or rec.unsupported:
        raise refusal
    if action.get("po_id") != po.erp_id:
        raise refusal
    approved = action.get("change") if isinstance(action.get("change"), dict) else {}
    # The request must BE the approved change, in both directions: a field that was approved but
    # is not sent (a split without its qty would move the whole PO) is refused like one that was
    # not approved. None and missing are the same.
    for field in CHANGE_FIELDS:
        sent, allowed = change.get(field), approved.get(field)
        if (None if sent is None else str(sent)) != (None if allowed is None else str(allowed)):
            raise ErpApiError(
                "BUSINESS_RULE",
                f"{field} differs from the approved action",
                {"reason": "CHANGE_NOT_APPROVED", "field": field},
            )
    # An approval authorises one change. The caller holds the row lock of the PO this approval is
    # bound to (see _locked_attempt), so two requests with different keys cannot both pass this
    # check: the second waits for the lock, then sees the first one's committed 200 answer.
    # A refused or failed attempt stores a non-200 answer and does not count. The test reset
    # deletes the stored answers, which makes the approval usable again with the data back at seed.
    used = ErpIdempotencyKey.objects.filter(
        tenant=tenant, status_code=200, body__po__last_change__approval_id=approval.pk
    ).exists()
    if used:
        raise ErpApiError(
            "BUSINESS_RULE",
            "approval_id was already applied; an approval authorises one change",
            {"reason": "APPROVAL_ALREADY_USED"},
        )
    return approval


def _recalc(po: PurchaseOrder, lines: list[PurchaseOrderLine]) -> None:
    po.amount = sum((ln.unit_price * ln.qty for ln in lines), Decimal(0)).quantize(Decimal("0.01"))
    po.expected_date = max(ln.due_date for ln in lines)


def _apply_rules(tenant: Tenant, po: PurchaseOrder, change: dict) -> dict:
    """The mock-erp rules (Store.patch_po) on ORM rows. Runs inside a savepoint."""
    po_id = po.erp_id
    if po.status != PurchaseOrder.Status.OPEN:
        raise ErpApiError(
            "BUSINESS_RULE",
            f"{po_id} is {po.status}; only OPEN POs can change",
            {"status": po.status},
        )
    new_date: date | None = change.get("expected_date")
    new_sup = change.get("supplier_id")
    qty = change.get("qty")
    item_id = change.get("item_id")
    if new_date is not None and new_date < po.order_date:
        raise ErpApiError(
            "BUSINESS_RULE",
            f"expected_date {new_date.isoformat()} is before the order date "
            f"{po.order_date.isoformat()}",
            {"order_date": po.order_date.isoformat()},
        )
    if qty is not None and new_sup is None:
        raise ErpApiError(
            "VALIDATION_ERROR", "qty needs supplier_id (split moves qty to another supplier)"
        )
    if new_sup is not None and new_sup == po.supplier.erp_id:
        raise ErpApiError("BUSINESS_RULE", f"{po_id} is already with {new_sup}")
    new_supplier = None
    if new_sup is not None:
        new_supplier = Supplier.objects.filter(tenant=tenant, erp_id=new_sup).first()
        if new_supplier is None:
            raise ErpApiError(
                "BUSINESS_RULE",
                f"supplier {new_sup} not found for this tenant",
                {"supplier_id": new_sup},
            )

    lines = list(po.lines.all())
    created: PurchaseOrder | None = None
    created_lines: list[PurchaseOrderLine] = []
    if new_sup is not None and qty is not None:
        matching = [ln for ln in lines if item_id is None or ln.item_id == item_id]
        if item_id is None and len(lines) > 1:
            raise ErpApiError("VALIDATION_ERROR", "item_id is required to split a multi-line PO")
        if not matching:
            raise ErpApiError(
                "BUSINESS_RULE", f"{po_id} has no line for {item_id}", {"item_id": item_id}
            )
        line = matching[0]
        alt = _alternate(tenant.pk, line.item_id, new_sup)
        if qty > line.qty:
            raise ErpApiError(
                "BUSINESS_RULE", f"cannot move {qty}; line has {line.qty}", {"line_qty": line.qty}
            )
        if qty == line.qty and len(lines) == 1:
            change_type = "REASSIGN"
            line.unit_price = alt.unit_price
            po.supplier = new_supplier
            if new_date:
                line.due_date = new_date
            line.save()
        else:
            change_type = "SPLIT"
            moved = PurchaseOrderLine(
                tenant=tenant,
                line_no=1,
                item_id=line.item_id,
                item_name=line.item_name,
                qty=qty,
                due_date=new_date or line.due_date,
                unit_price=alt.unit_price,
            )
            if qty == line.qty:
                lines.remove(line)
                line.delete()
            else:
                line.qty -= qty
                line.save()
            created = PurchaseOrder(
                tenant=tenant,
                erp_id=_next_po_id(tenant),
                supplier=new_supplier,
                order_date=date.today(),
                status=PurchaseOrder.Status.OPEN,
                split_from_po_id=po_id,
                currency=po.currency,
                amount=po.amount,
                expected_date=moved.due_date,
            )
            created.save()
            moved.po = created
            _recalc(created, [moved])
            created.save()
            moved.save()
            created_lines = [moved]
    elif new_sup is not None:
        change_type = "REASSIGN"
        for line in lines:
            line.unit_price = _alternate(tenant.pk, line.item_id, new_sup).unit_price
            if new_date:
                line.due_date = new_date
            line.save()
        po.supplier = new_supplier
    elif new_date is not None:
        change_type = "RESCHEDULE"
        for line in lines:
            line.due_date = new_date
            line.save()
    else:
        raise ErpApiError(
            "VALIDATION_ERROR", "nothing to change: send expected_date and/or supplier_id [+ qty]"
        )

    _recalc(po, lines)
    po.last_change = {
        "change_type": change_type,
        "changed_at": now_iso(),
        "approval_id": change.get("approval_id"),
        "reason": change.get("reason"),
    }
    po.save()
    return {
        "change_type": change_type,
        "po": po_body(po, lines, po.supplier.erp_id),
        "created_po": po_body(created, created_lines, new_sup) if created else None,
    }


def _audit(actor, action, tenant, po_id, correlation_id, data):
    record(
        actor,
        action,
        tenant=tenant,
        entity_type="PurchaseOrder",
        entity_id=po_id,
        correlation_id=correlation_id,
        data=data,
    )


def _locked_attempt(tenant, po_id, change, key, fp, correlation_id, actor) -> ApplyResult:
    po = (
        PurchaseOrder.objects.select_for_update(of=("self",))
        .filter(tenant=tenant, erp_id=po_id)
        .first()
    )
    seen = ErpIdempotencyKey.objects.select_for_update().filter(tenant=tenant, key=key).first()
    if seen is not None:
        if seen.fingerprint != fp:
            raise ErpApiError(
                "CONFLICT",
                "Idempotency-Key was already used with a different request",
                {"reason": "KEY_REUSED", "idempotency_key": key},
            )
        return ApplyResult(seen.status_code, seen.body, replayed=True)

    failure: ErpApiError | None = None
    result = None
    try:
        with transaction.atomic():  # savepoint: a refused change leaves no partial write
            if po is None:
                raise ErpApiError(
                    "NOT_FOUND", f"purchase order {po_id} not found", {"po_id": po_id}
                )
            approval = _check_approval(tenant, po, change)
            result = _apply_rules(tenant, po, change)
            _audit(
                actor,
                "erp.purchase_order.changed",
                tenant,
                po_id,
                correlation_id,
                {
                    "change_type": result["change_type"],
                    "approval_id": approval.pk,
                    "idempotency_key": key,
                    "created_po_id": (result["created_po"] or {}).get("po_id"),
                    "changes": {k: str(v) for k, v in change.items() if v is not None},
                },
            )
    except ErpApiError as exc:
        failure = exc

    if failure is None:
        status, body = 200, {"idempotency_key": key, **result}
    else:
        status, body = failure.status_code, failure.body(correlation_id)
        if failure.code != "NOT_FOUND":
            _audit(
                actor,
                "erp.purchase_order.change_refused",
                tenant,
                po_id,
                correlation_id,
                {
                    "code": failure.code,
                    "message": failure.message,
                    "reason": failure.contract_details.get("reason"),
                    "idempotency_key": key,
                },
            )
    ErpIdempotencyKey.objects.create(
        tenant=tenant, key=key, fingerprint=fp, po_erp_id=po_id, status_code=status, body=body
    )
    return ApplyResult(status, body)


def apply_change(
    tenant: Tenant,
    po_id: str,
    change: dict,
    idempotency_key: str,
    *,
    correlation_id: str | None = None,
    actor="SYSTEM",
) -> ApplyResult:
    """PATCH /erp/purchase-orders/{po_id}: atomic, row-locked, audited, idempotent.

    `change` holds already validated values (expected_date as `date`). The first answer for an
    (tenant, key) is stored, errors included, and replayed for the same request; the same key
    with another request is a 409 KEY_REUSED. A refusal (404, 422) leaves the data unchanged.
    """
    fp = fingerprint(
        po_id,
        tenant.pk,
        {k: (v.isoformat() if isinstance(v, date) else v) for k, v in change.items()},
    )
    for _ in range(3):
        try:
            with transaction.atomic():
                return _locked_attempt(
                    tenant, po_id, change, idempotency_key, fp, correlation_id, actor
                )
        except IntegrityError:
            continue  # a concurrent request stored this key first: read it on the next pass
    raise ErpApiError(
        "CONFLICT",
        "a request with this Idempotency-Key is still in progress; retry later",
        {"reason": "IN_FLIGHT", "idempotency_key": idempotency_key},
    )


# ---------------------------------------------------------------------------- test controls
# Only reachable when settings.ERP_TEST_ENDPOINTS is on (erp_views). Always one tenant.


def get_chaos(tenant: Tenant) -> tuple[str, float | None]:
    state = ErpChaosState.objects.filter(tenant=tenant).first()
    return (state.mode, state.delay_seconds) if state else ("off", None)


def set_chaos(tenant: Tenant, mode: str, delay_seconds: float | None) -> None:
    ErpChaosState.objects.update_or_create(
        tenant=tenant, defaults={"mode": mode, "delay_seconds": delay_seconds}
    )


def log_request(tenant: Tenant, **fields) -> None:
    ErpRequestLog.objects.create(tenant=tenant, **fields)
    if ErpRequestLog.objects.filter(tenant=tenant).count() > REQUEST_LOG_MAX:
        old = list(
            ErpRequestLog.objects.filter(tenant=tenant)
            .order_by("-id")
            .values_list("id", flat=True)[REQUEST_LOG_MAX:]
        )
        ErpRequestLog.objects.filter(pk__in=old).delete()


def list_requests(tenant_id: str, method=None, po_id=None, path_contains=None) -> list[dict]:
    qs = ErpRequestLog.objects.filter(tenant_id=tenant_id).order_by("id")
    if method:
        qs = qs.filter(method=method.upper())
    if po_id:
        qs = qs.filter(po_id=po_id) | qs.filter(path__endswith="/" + po_id)
    if path_contains:
        qs = qs.filter(path__contains=path_contains)
    rows = []
    for r in qs.order_by("id"):
        row = {
            "time": r.created_at.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
            "method": r.method,
            "path": r.path,
            "query": r.query,
            "tenant_id": r.tenant_id,
            "correlation_id": r.correlation_id,
            "idempotency_key": r.idempotency_key or None,
            "status": r.status,
            "write_applied": r.write_applied,
        }
        if r.po_id:
            row["po_id"] = r.po_id
        if r.body is not None:
            row["body"] = r.body
        if r.replayed:
            row["replayed"] = True
        rows.append(row)
    return rows


def reset_tenant(tenant: Tenant) -> dict:
    """Put the ERP tables of ONE tenant back to the seed: POs created by splits are removed,
    changed POs / suppliers / lines / inventory / alternates / shipments reloaded, idempotency
    keys, request log and chaos cleared. Cases, approvals, executions, audit rows, users, keys
    and other tenants are not touched."""
    with transaction.atomic():
        PurchaseOrder.objects.filter(tenant=tenant).exclude(split_from_po_id="").delete()
        PurchaseOrder.objects.filter(tenant=tenant).update(last_change=None, split_from_po_id="")
        for model in (ErpIdempotencyKey, ErpRequestLog, ErpChaosState):
            model.objects.filter(tenant=tenant).delete()
        call_command("load_seed", tenant=tenant.pk, stdout=io.StringIO())
    return {
        "suppliers": Supplier.objects.filter(tenant=tenant).count(),
        "purchase_orders": PurchaseOrder.objects.filter(tenant=tenant).count(),
        "inventory": Inventory.objects.filter(tenant=tenant).count(),
        "alternate_suppliers": AlternateSupplier.objects.filter(tenant=tenant).count(),
        "shipments": Shipment.objects.filter(tenant=tenant).count(),
    }
