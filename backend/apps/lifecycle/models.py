"""Supplier lifecycle (N-17, FR-09): stage, documents, stage requests, offboarding.

Everything is tenant-owned. The stage lives in `SupplierLifecycle`; a supplier without a row
counts as ACTIVE (the ERP seed only knows active suppliers). The stage changes only inside
`services.decide_stage_request` (approval) and the offboarding services, each writing a
`StageHistory` row and an audit event.
"""

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from apps.core.models import Supplier, TenantOwned


class Stage(models.TextChoices):
    PROSPECT = "PROSPECT"
    ONBOARDING = "ONBOARDING"
    QUALIFICATION = "QUALIFICATION"  # "Qualified" in the BRD
    ACTIVE = "ACTIVE"
    UNDER_REVIEW = "UNDER_REVIEW"
    OFFBOARDING = "OFFBOARDING"
    OFFBOARDED = "OFFBOARDED"


class DocumentType(models.TextChoices):
    ISO_9001 = "ISO_9001"
    INSURANCE = "INSURANCE"
    TAX_CERT = "TAX_CERT"
    NDA = "NDA"
    ESG = "ESG"
    BANK_DETAILS = "BANK_DETAILS"


class SupplierLifecycle(TenantOwned):
    tenant_parent = "supplier"

    supplier = models.OneToOneField(Supplier, on_delete=models.CASCADE, related_name="lifecycle")
    stage = models.CharField(max_length=16, choices=Stage.choices, default=Stage.ACTIVE)
    stage_entered_at = models.DateTimeField(default=timezone.now)
    owner = models.CharField(max_length=120, blank=True)

    class Meta:
        indexes = [models.Index(fields=["tenant", "stage"], name="lc_tenant_stage_idx")]


class StageHistory(TenantOwned):
    tenant_parent = "supplier"

    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, related_name="stage_history")
    from_stage = models.CharField(max_length=16, choices=Stage.choices)
    to_stage = models.CharField(max_length=16, choices=Stage.choices)
    stage_request = models.ForeignKey(
        "StageRequest", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name_plural = "stage history"


class SupplierDocument(TenantOwned):
    id_prefix = "DOC"
    tenant_parent = "supplier"

    id = models.CharField(primary_key=True, max_length=20, editable=False)
    supplier = models.ForeignKey(Supplier, on_delete=models.CASCADE, related_name="documents")
    doc_type = models.CharField(max_length=16, choices=DocumentType.choices)
    expires_on = models.DateField(null=True, blank=True)  # null = never provided (MISSING)

    class Meta:
        ordering = ["supplier__erp_id", "doc_type"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "supplier", "doc_type"], name="uniq_doc_tenant_supplier_type"
            ),
        ]


class StageRequest(TenantOwned):
    class Status(models.TextChoices):
        PENDING = "PENDING"
        APPROVED = "APPROVED"
        REJECTED = "REJECTED"
        CANCELLED = "CANCELLED"

    id_prefix = "SRQ"
    tenant_parent = "supplier"

    id = models.CharField(primary_key=True, max_length=20, editable=False)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="stage_requests")
    from_stage = models.CharField(max_length=16, choices=Stage.choices)
    to_stage = models.CharField(max_length=16, choices=Stage.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    reason = models.TextField(blank=True)
    comment = models.TextField(blank=True)
    documents_check = models.JSONField(default=list, blank=True)
    approval_ref = models.CharField(max_length=40, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "supplier"],
                condition=Q(status="PENDING"),
                name="uniq_stagerequest_one_pending",
            ),
            models.CheckConstraint(
                condition=Q(decided_by__isnull=True) | ~Q(decided_by=F("requested_by")),
                name="stagerequest_decider_not_requester",
            ),
        ]
        indexes = [models.Index(fields=["tenant", "status"], name="srq_tenant_status_idx")]


class Offboarding(TenantOwned):
    class Status(models.TextChoices):
        IN_PROGRESS = "IN_PROGRESS"
        COMPLETED = "COMPLETED"

    id_prefix = "OFB"
    tenant_parent = "supplier"

    id = models.CharField(primary_key=True, max_length=20, editable=False)
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="offboardings")
    reason = models.TextField()
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.IN_PROGRESS)
    target_date = models.DateField()
    started_on = models.DateField()
    started_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "supplier"],
                condition=Q(status="IN_PROGRESS"),
                name="uniq_offboarding_one_in_progress",
            ),
        ]


class OffboardingItem(TenantOwned):
    tenant_parent = "offboarding"

    offboarding = models.ForeignKey(Offboarding, on_delete=models.CASCADE, related_name="items")
    key = models.CharField(max_length=24)
    position = models.PositiveSmallIntegerField()
    done = models.BooleanField(default=False)

    class Meta:
        ordering = ["offboarding", "position"]
        constraints = [
            models.UniqueConstraint(fields=["offboarding", "key"], name="uniq_obitem_key"),
        ]
