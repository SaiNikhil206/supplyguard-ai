"""Demo data for the lifecycle screens, consistent with the ERP seed suppliers.

Mirrors the stages of frontend/src/mocks/handlers/lifecycle.ts: SUP-1007/1008 under review,
SUP-1009 offboarding (in progress), SUP-1012 offboarded, SUP-1013/1017 prospects, SUP-1014/1016
onboarding, SUP-1015 in qualification, everything else active. Documents are spread around
"today" so there are expired, expiring (10/25/40 days) and missing ones; SUP-1015/1016 hold clean
documents and SUP-1014 has an expired ISO 9001 and no insurance, so both outcomes of the
stage-request flow can be demoed. Idempotent: rows are found by natural key and updated.
"""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.core.models import Supplier

from . import services
from .models import (
    DocumentType,
    Offboarding,
    OffboardingItem,
    Stage,
    StageRequest,
    SupplierDocument,
    SupplierLifecycle,
)
from .rules import CHECKLIST, document_status

OWNERS = ["Pranav Procurement", "Asha Admin", "Meera Nair", "Dev Kapoor"]
STAGE_OF = {
    "SUP-1007": Stage.UNDER_REVIEW,
    "SUP-1008": Stage.UNDER_REVIEW,
    "SUP-1009": Stage.OFFBOARDING,
    "SUP-1012": Stage.OFFBOARDED,
    "SUP-1013": Stage.PROSPECT,
    "SUP-1014": Stage.ONBOARDING,
    "SUP-1015": Stage.QUALIFICATION,
    "SUP-1016": Stage.ONBOARDING,
    "SUP-1017": Stage.PROSPECT,
}
SHORT_STAGE_DAYS = {"SUP-1013": 6, "SUP-1014": 12, "SUP-1015": 21, "SUP-1016": 4, "SUP-1017": 15}
CLEAN = ("SUP-1015", "SUP-1016")
DOC_TYPES = (
    DocumentType.ISO_9001,
    DocumentType.INSURANCE,
    DocumentType.TAX_CERT,
    DocumentType.NDA,
    DocumentType.ESG,
)
# Fixed expiry offsets (days from today) for the first suppliers so every status is present.
SHOWCASE = {
    ("SUP-1001", DocumentType.ISO_9001): 10,
    ("SUP-1001", DocumentType.INSURANCE): 25,
    ("SUP-1002", DocumentType.NDA): 40,
    ("SUP-1003", DocumentType.TAX_CERT): -12,
    ("SUP-1004", DocumentType.ESG): None,
}
CHECKLIST_DONE = {"SUP-1009": ("OPEN_POS_CLOSED", "ACCESS_REVOKED")}


def _doc_expiry(erp_id, index, type_index, doc_type, today):
    """Offset in days (None = missing) for one supplier/document pair."""
    if (erp_id, doc_type) in SHOWCASE:
        return SHOWCASE[(erp_id, doc_type)]
    if erp_id in CLEAN:
        return 180 + type_index * 30
    if erp_id == "SUP-1014" and doc_type == DocumentType.ISO_9001:
        return -12
    if erp_id == "SUP-1014" and doc_type == DocumentType.INSURANCE:
        return None
    return 60 + ((index * 53 + type_index * 91) % 300)  # always valid for the rest


@transaction.atomic
def seed_tenant(tenant, *, on=None) -> dict:
    on = on or services.today()
    suppliers = list(Supplier.objects.filter(tenant=tenant).order_by("erp_id"))
    stats = {"lifecycle": 0, "documents": 0, "offboardings": 0}
    now = timezone.now()
    for i, s in enumerate(suppliers):
        stage = STAGE_OF.get(s.erp_id, Stage.ACTIVE)
        days = SHORT_STAGE_DAYS.get(s.erp_id, 20 + (i * 37) % 340)
        SupplierLifecycle.objects.update_or_create(
            tenant=tenant,
            supplier=s,
            defaults={
                "stage": stage,
                "stage_entered_at": now - timedelta(days=days),
                "owner": OWNERS[i % len(OWNERS)],
            },
        )
        stats["lifecycle"] += 1
        if stage in (Stage.PROSPECT, Stage.OFFBOARDED):
            continue
        for ti, doc_type in enumerate(DOC_TYPES):
            offset = _doc_expiry(s.erp_id, i, ti, doc_type, on)
            expires = None if offset is None else on + timedelta(days=offset)
            SupplierDocument.objects.update_or_create(
                tenant=tenant, supplier=s, doc_type=doc_type, defaults={"expires_on": expires}
            )
            stats["documents"] += 1
    stats["offboardings"] = _seed_offboardings(tenant, on)
    return stats


def _seed_offboardings(tenant, on) -> int:
    specs = {
        "SUP-1009": (
            "Repeated late deliveries and unresolved quality escalations",
            on + timedelta(days=29),
            on - timedelta(days=14),
            Offboarding.Status.IN_PROGRESS,
        ),
        "SUP-1012": (
            "Category consolidated to a single fastener supplier",
            on - timedelta(days=32),
            on - timedelta(days=78),
            Offboarding.Status.COMPLETED,
        ),
    }
    count = 0
    for erp_id, (reason, target, started, status) in specs.items():
        supplier = Supplier.objects.filter(tenant=tenant, erp_id=erp_id).first()
        if supplier is None:
            continue
        ob = Offboarding.objects.filter(tenant=tenant, supplier=supplier).first()
        if ob is None:
            ob = Offboarding.objects.create(
                tenant=tenant,
                supplier=supplier,
                reason=reason,
                target_date=target,
                started_on=started,
                status=status,
            )
        done = [k for k, _ in CHECKLIST] if status == "COMPLETED" else CHECKLIST_DONE[erp_id]
        for pos, (key, _) in enumerate(CHECKLIST):
            OffboardingItem.objects.update_or_create(
                tenant=tenant,
                offboarding=ob,
                key=key,
                defaults={"position": pos, "done": key in done},
            )
        count += 1
    return count


def showcase_summary(tenant, on=None) -> dict:
    """Counts per document status, for the command output and tests."""
    on = on or services.today()
    out = {"VALID": 0, "EXPIRING": 0, "EXPIRED": 0, "MISSING": 0}
    for d in SupplierDocument.objects.filter(tenant=tenant):
        out[document_status(d.expires_on, on)] += 1
    out["pending_requests"] = StageRequest.objects.filter(tenant=tenant, status="PENDING").count()
    return out
