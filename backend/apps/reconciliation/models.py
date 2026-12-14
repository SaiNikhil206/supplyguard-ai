"""Reconciliation of approved ERP changes against what the ERP holds now (N-18, FR-21).

A `ReconciliationRun` is one pass over the tenant's SUCCEEDED executions. A `DriftItem` is the
current finding for one execution: OPEN while the ERP differs from what was approved, RESOLVED
once a later run finds it matching again. Nothing here writes to the ERP.
"""

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import Execution, TenantOwned


class ReconciliationRun(TenantOwned):
    class Trigger(models.TextChoices):
        SCHEDULED = "SCHEDULED"
        ON_DEMAND = "ON_DEMAND"

    class Status(models.TextChoices):
        RUNNING = "RUNNING"
        COMPLETED = "COMPLETED"
        FAILED = "FAILED"

    id_prefix = "REC-RUN"

    id = models.CharField(primary_key=True, max_length=20, editable=False)
    trigger = models.CharField(max_length=10, choices=Trigger.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    started_at = models.DateTimeField(default=timezone.now)
    finished_at = models.DateTimeField(null=True, blank=True)
    checked_count = models.PositiveIntegerField(default=0)
    drift_count = models.PositiveIntegerField(default=0)
    drift_by_kind = models.JSONField(default=dict, blank=True)
    error = models.CharField(max_length=300, blank=True, default="")
    triggered_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )

    class Meta:
        ordering = ["-started_at", "-id"]
        indexes = [models.Index(fields=["tenant", "-started_at"], name="recrun_tenant_started_idx")]


class DriftItem(TenantOwned):
    class Kind(models.TextChoices):
        MISSING = "MISSING"
        PARTIAL = "PARTIAL"
        CHANGED_AFTER_WRITE = "CHANGED_AFTER_WRITE"

    class Status(models.TextChoices):
        OPEN = "OPEN"
        RESOLVED = "RESOLVED"

    tenant_parent = "execution"

    execution = models.OneToOneField(Execution, on_delete=models.CASCADE, related_name="drift")
    run = models.ForeignKey(ReconciliationRun, on_delete=models.CASCADE, related_name="items")
    case_id = models.CharField(max_length=20)
    po_id = models.CharField(max_length=40)
    kind = models.CharField(max_length=20, choices=Kind.choices)
    expected = models.JSONField(default=dict)
    actual = models.JSONField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    detected_at = models.DateTimeField(default=timezone.now)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-detected_at", "-execution_id"]
        indexes = [models.Index(fields=["tenant", "status"], name="drift_tenant_status_idx")]
