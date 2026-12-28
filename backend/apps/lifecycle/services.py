"""Lifecycle writes. Every write is atomic and audited (`apps.audit.record`).

The supplier stage changes only here: `decide_stage_request` (approval of a stage request) and
the offboarding functions. A refused approval changes nothing and is audited as
`lifecycle.stage.approval_refused`.
"""

from datetime import date

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.dateparse import parse_date

from apps.accounts.ids import format_user_id
from apps.audit import record
from apps.core.models import PurchaseOrder, Supplier

from .exceptions import BusinessRule, Conflict
from .models import (
    Offboarding,
    OffboardingItem,
    Stage,
    StageHistory,
    StageRequest,
    SupplierDocument,
    SupplierLifecycle,
)
from .rules import CHECKLIST, REQUIRED_DOCUMENTS, document_status, next_stage_for


def today() -> date:
    """Today's date; `LIFECYCLE_TODAY` (ISO date) pins it for demos and tests."""
    pinned = getattr(settings, "LIFECYCLE_TODAY", None)
    return parse_date(str(pinned)) if pinned else timezone.localdate()


def user_name(user) -> str:
    return (user.name or user.username) if user else ""


def user_ref(user) -> str | None:
    return format_user_id(user.pk) if user else None


def current_stage(supplier: Supplier) -> str:
    row = getattr(supplier, "lifecycle", None) if hasattr(supplier, "lifecycle") else None
    return row.stage if row else Stage.ACTIVE.value


def document_check(tenant, supplier, on: date | None = None) -> list[dict]:
    """One row per required document type; a type with no record counts as MISSING."""
    on = on or today()
    held = {
        d.doc_type: d for d in SupplierDocument.objects.filter(tenant=tenant, supplier=supplier)
    }
    out = []
    for doc_type in REQUIRED_DOCUMENTS:
        doc = held.get(doc_type.value)
        expires = doc.expires_on if doc else None
        out.append(
            {
                "type": doc_type.value,
                "status": document_status(expires, on),
                "expires_on": expires.isoformat() if expires else None,
            }
        )
    return out


def failing_documents(check: list[dict]) -> list[dict]:
    return [c for c in check if c["status"] != "VALID"]


def _set_stage(supplier, tenant, to_stage, actor, request=None, owner=None):
    row, _ = SupplierLifecycle.objects.select_for_update().get_or_create(
        supplier=supplier, tenant=tenant, defaults={"stage": Stage.ACTIVE}
    )
    previous = row.stage
    row.stage = to_stage
    row.stage_entered_at = timezone.now()
    row.save(update_fields=["stage", "stage_entered_at"])
    StageHistory.objects.create(
        tenant=tenant,
        supplier=supplier,
        from_stage=previous,
        to_stage=to_stage,
        stage_request=request,
        actor=actor,
    )
    return previous


# ---- stage requests ----------------------------------------------------------------------------
def create_stage_request(user, supplier, to_stage, reason) -> StageRequest:
    tenant = user.tenant
    with transaction.atomic():
        lifecycle = (
            SupplierLifecycle.objects.select_for_update()
            .filter(tenant=tenant, supplier=supplier)
            .first()
        )
        stage = lifecycle.stage if lifecycle else Stage.ACTIVE.value
        if next_stage_for(stage) != to_stage:
            raise BusinessRule(
                "Not a legal move: only Prospect or Onboarding to Qualification, "
                "and Qualification to Active.",
                from_stage=stage,
                to_stage=to_stage,
            )
        try:
            with transaction.atomic():
                sr = StageRequest.objects.create(
                    tenant=tenant,
                    supplier=supplier,
                    from_stage=stage,
                    to_stage=to_stage,
                    requested_by=user,
                    reason=reason,
                )
        except IntegrityError as exc:
            raise Conflict("A stage request is already pending for this supplier.") from exc
        record(
            user,
            "lifecycle.stage.requested",
            sr,
            data={"supplier_id": supplier.erp_id, "from": stage, "to": to_stage, "reason": reason},
        )
    return sr


def decide_stage_request(user, request_id: str, decision: str, comment: str) -> StageRequest:
    """decision is 'approve' or 'reject'. The requester may not decide their own request."""
    tenant = user.tenant
    refused = None
    with transaction.atomic():
        sr = (
            StageRequest.objects.select_for_update(of=("self",))
            .select_related("supplier", "requested_by")
            .filter(tenant=tenant, pk=request_id)
            .first()
        )
        if sr is None:
            from rest_framework.exceptions import NotFound

            raise NotFound()
        if sr.status != StageRequest.Status.PENDING:
            raise Conflict("This request has already been decided.")
        if sr.requested_by_id == user.pk:
            raise Conflict("You cannot decide your own request.")
        supplier = sr.supplier
        if decision == "reject":
            _finish(sr, user, StageRequest.Status.REJECTED, comment)
            record(
                user,
                "lifecycle.stage.rejected",
                sr,
                data={
                    "supplier_id": supplier.erp_id,
                    "from": sr.from_stage,
                    "to": sr.to_stage,
                    "comment": comment,
                },
            )
            return sr
        lifecycle = (
            SupplierLifecycle.objects.select_for_update()
            .filter(tenant=tenant, supplier=supplier)
            .first()
        )
        stage = lifecycle.stage if lifecycle else Stage.ACTIVE.value
        if stage != sr.from_stage:
            raise Conflict("The supplier is no longer in the requested starting stage.")
        check = document_check(tenant, supplier)
        failing = failing_documents(check)
        if failing:
            refused = failing
        else:
            _set_stage(supplier, tenant, sr.to_stage, user, request=sr)
            sr.documents_check = check
            _finish(sr, user, StageRequest.Status.APPROVED, comment)
            sr.approval_ref = f"{sr.pk}/{user_ref(user)}"
            sr.save(update_fields=["approval_ref"])
            record(
                user,
                "lifecycle.stage.changed",
                sr,
                data={
                    "supplier_id": supplier.erp_id,
                    "from": sr.from_stage,
                    "to": sr.to_stage,
                    "comment": comment,
                    "approval_ref": sr.approval_ref,
                },
            )
            return sr
    record(
        user,
        "lifecycle.stage.approval_refused",
        sr,
        data={"supplier_id": supplier.erp_id, "documents": refused},
    )
    raise BusinessRule(
        "Required documents are missing, expired or expiring. Nothing was changed.",
        documents=refused,
    )


def _finish(sr, user, status, comment):
    sr.status = status
    sr.decided_by = user
    sr.decided_at = timezone.now()
    sr.comment = comment
    sr.save(update_fields=["status", "decided_by", "decided_at", "comment", "documents_check"])


# ---- offboarding -------------------------------------------------------------------------------
def start_offboarding(user, supplier, reason: str, target_date: date) -> Offboarding:
    tenant = user.tenant
    with transaction.atomic():
        lifecycle = (
            SupplierLifecycle.objects.select_for_update()
            .filter(tenant=tenant, supplier=supplier)
            .first()
        )
        stage = lifecycle.stage if lifecycle else Stage.ACTIVE.value
        if stage in (Stage.OFFBOARDING, Stage.OFFBOARDED):
            raise Conflict("An offboarding is already in progress or completed for this supplier.")
        try:
            with transaction.atomic():
                ob = Offboarding.objects.create(
                    tenant=tenant,
                    supplier=supplier,
                    reason=reason,
                    target_date=target_date,
                    started_on=today(),
                    started_by=user,
                )
        except IntegrityError as exc:
            raise Conflict("An offboarding is already in progress for this supplier.") from exc
        OffboardingItem.objects.bulk_create(
            [
                OffboardingItem(tenant=tenant, offboarding=ob, key=key, position=i)
                for i, (key, _) in enumerate(CHECKLIST)
            ]
        )
        _set_stage(supplier, tenant, Stage.OFFBOARDING, user)
        record(
            user,
            "lifecycle.offboarding.started",
            ob,
            data={
                "supplier_id": supplier.erp_id,
                "reason": reason,
                "target_date": target_date.isoformat(),
            },
        )
    return ob


def set_checklist_item(user, offboarding_id: str, key: str, done: bool) -> Offboarding:
    tenant = user.tenant
    with transaction.atomic():
        ob = (
            Offboarding.objects.select_for_update(of=("self",))
            .select_related("supplier")
            .filter(tenant=tenant, pk=offboarding_id)
            .first()
        )
        if ob is None:
            from rest_framework.exceptions import NotFound

            raise NotFound()
        item = OffboardingItem.objects.filter(offboarding=ob, key=key).first()
        if item is None:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"key": ["Unknown checklist key."]})
        item.done = done
        item.save(update_fields=["done"])
        all_done = not OffboardingItem.objects.filter(offboarding=ob, done=False).exists()
        new_status = Offboarding.Status.COMPLETED if all_done else Offboarding.Status.IN_PROGRESS
        changed = new_status != ob.status
        if changed:
            try:
                with transaction.atomic():
                    ob.status = new_status
                    ob.save(update_fields=["status"])
            except IntegrityError as exc:  # re-opening while a newer offboarding is running
                raise Conflict("Another offboarding is in progress for this supplier.") from exc
            to_stage = Stage.OFFBOARDED if all_done else Stage.OFFBOARDING
            _set_stage(ob.supplier, tenant, to_stage, user)
        record(
            user,
            "lifecycle.offboarding.checklist",
            ob,
            data={"supplier_id": ob.supplier.erp_id, "key": key, "done": done, "status": ob.status},
        )
        if changed and all_done:
            record(
                user,
                "lifecycle.offboarding.completed",
                ob,
                data={"supplier_id": ob.supplier.erp_id},
            )
    return ob


def open_po_count(tenant, supplier) -> int:
    return PurchaseOrder.objects.filter(tenant=tenant, supplier=supplier, status="OPEN").count()
