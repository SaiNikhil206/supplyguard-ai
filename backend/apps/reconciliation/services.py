"""Run a reconciliation: compare each SUCCEEDED execution's approved change with the ERP now.

The ERP is read only through `apps.integrations.erp` (read-only adapter). Per execution the
approved `request_payload` is `{po_id, change}`; the supported fields are `supplier_id`, `qty`
and `expected_date` (INVENTORY_TRANSFER has no PO field in the ERP and is not checked).

Where the change landed:
- `supplier_id` without a matching PO now: a split creates a new PO at the new supplier with
  `split_from_po_id == po_id`; the check reads that PO. A reassign leaves the same PO with the
  new supplier.
- Drift kinds: MISSING = the PO (or the split PO) is not in the ERP; PARTIAL = some approved
  fields match and some do not; CHANGED_AFTER_WRITE = every approved field now differs from the
  approved value (the write happened, something changed it since).
A later run that finds the execution matching again marks its item RESOLVED.
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from apps.audit import record
from apps.core.models import Execution
from apps.integrations import erp
from apps.tenants.models import Tenant

from .models import DriftItem, ReconciliationRun

logger = logging.getLogger(__name__)

CHECKABLE_FIELDS = ("supplier_id", "qty", "expected_date")
STALE_RUN_MINUTES = 10
DEFAULT_MAX_EXECUTIONS = 200
DEFAULT_TOTAL_SECONDS = 60.0


class RunInProgress(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "A reconciliation run is already in progress."
    default_code = "conflict"


def start_run(tenant, trigger, user=None) -> ReconciliationRun:
    """Create the RUNNING row; 409 while another run of the tenant is in flight."""
    with transaction.atomic():
        Tenant.objects.select_for_update().get(pk=tenant.pk)  # serialises concurrent starts
        cutoff = timezone.now() - timedelta(minutes=STALE_RUN_MINUTES)
        running = ReconciliationRun.objects.filter(
            tenant=tenant, status=ReconciliationRun.Status.RUNNING
        )
        # a run that never finished (crashed worker) must not block the tenant for ever
        running.filter(started_at__lt=cutoff).update(
            status=ReconciliationRun.Status.FAILED,
            finished_at=timezone.now(),
            error="Run did not finish.",
        )
        if running.exists():
            raise RunInProgress()
        return ReconciliationRun.objects.create(
            tenant=tenant, trigger=trigger, triggered_by=user
        )


def _line_qty(po: dict, item_id=None) -> int:
    lines = [ln for ln in po.get("lines") or [] if item_id is None or ln.get("item_id") == item_id]
    return sum(int(ln.get("qty") or 0) for ln in lines)


def _po_date(po: dict):
    return po.get("expected_date") or max(
        (ln.get("due_date") for ln in po.get("lines") or [] if ln.get("due_date")), default=None
    )


def compare(execution: Execution, read_po, read_supplier_pos) -> dict | None:
    """Drift for one execution as `{kind, expected, actual}`, or None when the ERP matches /
    the change cannot be checked. `read_po(po_id)` raises ErpNotFound for an unknown PO."""
    payload = execution.request_payload or {}
    po_id = payload.get("po_id")
    change = payload.get("change") or {}
    wanted = {k: change[k] for k in CHECKABLE_FIELDS if change.get(k) is not None}
    if not po_id or not wanted:
        return None
    if "qty" in wanted:
        wanted["qty"] = int(wanted["qty"])
    new_supplier = wanted.get("supplier_id")
    try:
        po = read_po(po_id)
    except erp.ErpNotFound:
        return {"kind": "MISSING", "expected": {"po_id": po_id, **wanted}, "actual": None}

    target = po
    if new_supplier and po.get("supplier_id") != new_supplier:
        target = next(
            (
                p
                for p in read_supplier_pos(new_supplier)
                if p.get("split_from_po_id") == po_id
            ),
            None,
        )
        if target is None:
            return {
                "kind": "MISSING",
                "expected": {"po_id": po_id, **wanted},
                "actual": {"supplier_id": po.get("supplier_id")},
            }
    item_id = change.get("item_id")
    actual_all = {
        "supplier_id": target.get("supplier_id"),
        "qty": _line_qty(target, item_id if target is po else None),
        "expected_date": _po_date(target),
    }
    # an unchanged qty on a whole-PO reassign is not an approved field to compare
    expected = {k: v for k, v in wanted.items() if not (k == "qty" and target is po)}
    if not expected:
        return None
    actual = {k: actual_all[k] for k in expected}
    matching = [k for k in expected if str(actual[k]) == str(expected[k])]
    if len(matching) == len(expected):
        return None
    kind = "PARTIAL" if matching else "CHANGED_AFTER_WRITE"
    return {"kind": kind, "expected": expected, "actual": actual}


def execute_run(run: ReconciliationRun) -> ReconciliationRun:
    """Do the comparison and finish the run (COMPLETED, or FAILED when the ERP cannot be read)."""
    tenant = run.tenant
    limit = getattr(settings, "RECONCILIATION_MAX_EXECUTIONS", DEFAULT_MAX_EXECUTIONS)
    executions = list(
        Execution.objects.filter(tenant=tenant, status=Execution.Status.SUCCEEDED)
        .select_related("approval__risk_case")
        .order_by("-finished_at", "-id")[:limit]
    )
    cid = None
    client = erp.make_http_client(
        settings.ERP_BASE_URL, settings.ERP_API_KEY, settings.ERP_TIMEOUT_SECONDS
    )
    budget = erp.new_budget(
        settings.ERP_TIMEOUT_SECONDS,
        getattr(settings, "RECONCILIATION_TOTAL_SECONDS", DEFAULT_TOTAL_SECONDS),
    )
    po_cache: dict[str, dict | None] = {}
    sup_cache: dict[str, list] = {}

    def read_po(po_id):
        if po_id not in po_cache:
            try:
                po_cache[po_id] = erp.fetch_purchase_order(client, po_id, tenant.pk, cid, budget)
            except erp.ErpNotFound:
                po_cache[po_id] = None
        if po_cache[po_id] is None:
            raise erp.ErpNotFound(po_id)
        return po_cache[po_id]

    def read_supplier_pos(supplier_id):
        if supplier_id not in sup_cache:
            sup_cache[supplier_id] = erp.fetch_purchase_orders_of_supplier(
                client, supplier_id, tenant.pk, cid, budget
            )
        return sup_cache[supplier_id]

    findings: list[tuple[Execution, dict | None]] = []
    error = ""
    try:
        for execution in executions:
            findings.append((execution, compare(execution, read_po, read_supplier_pos)))
    except erp.ErpError as exc:
        error = f"ERP could not be read ({type(exc).__name__})."
    finally:
        client.close()

    now = timezone.now()
    with transaction.atomic():
        if error:
            run.status = ReconciliationRun.Status.FAILED
            run.error = error
            run.checked_count = len(findings)
        else:
            _apply(run, findings, now)
            run.status = ReconciliationRun.Status.COMPLETED
            run.checked_count = len(findings)
            counts = {k: 0 for k in DriftItem.Kind.values}
            for item in DriftItem.objects.filter(tenant=tenant, status=DriftItem.Status.OPEN):
                counts[item.kind] += 1
            run.drift_by_kind = counts
            run.drift_count = sum(counts.values())
        run.finished_at = now
        run.save()
    return run


def _apply(run, findings, now):
    for execution, drift in findings:
        existing = DriftItem.objects.filter(execution=execution).first()
        if drift is None:
            if existing and existing.status == DriftItem.Status.OPEN:
                existing.status = DriftItem.Status.RESOLVED
                existing.resolved_at = now
                existing.run = run
                existing.save()
            continue
        fields = {
            "run": run,
            "case_id": execution.approval.risk_case_id,
            "po_id": (execution.request_payload or {}).get("po_id", ""),
            "kind": drift["kind"],
            "expected": drift["expected"],
            "actual": drift["actual"],
        }
        if existing is None:
            DriftItem.objects.create(
                tenant=run.tenant, execution=execution, detected_at=now, **fields
            )
            continue
        reopened = existing.status == DriftItem.Status.RESOLVED
        for k, v in fields.items():
            setattr(existing, k, v)
        if reopened:
            existing.status = DriftItem.Status.OPEN
            existing.detected_at = now
            existing.resolved_at = None
        existing.save()


def run_reconciliation(tenant, trigger, user=None) -> ReconciliationRun:
    run = start_run(tenant, trigger, user)
    try:
        run = execute_run(run)
    except Exception:
        logger.exception("reconciliation run %s crashed", run.pk)
        ReconciliationRun.objects.filter(pk=run.pk).update(
            status=ReconciliationRun.Status.FAILED,
            finished_at=timezone.now(),
            error="Run failed unexpectedly.",
        )
        run.refresh_from_db()
    record(
        user or "SYSTEM",
        "reconciliation.run",
        run,
        tenant=tenant,
        data={
            "trigger": run.trigger,
            "status": run.status,
            "checked_count": run.checked_count,
            "drift_count": run.drift_count,
        },
    )
    return run
