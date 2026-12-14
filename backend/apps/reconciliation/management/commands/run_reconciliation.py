"""Scheduled reconciliation: one run per ACTIVE tenant (trigger SCHEDULED).

    python manage.py run_reconciliation [--tenant TEN-A]
"""

from django.core.management.base import BaseCommand

from apps.reconciliation import services
from apps.reconciliation.models import ReconciliationRun
from apps.tenants.models import Tenant


class Command(BaseCommand):
    help = "Reconcile approved ERP changes against the ERP for every active tenant."

    def add_arguments(self, parser):
        parser.add_argument("--tenant", help="only this tenant id")

    def handle(self, *args, **options):
        tenants = Tenant.objects.filter(status=Tenant.Status.ACTIVE)
        if options["tenant"]:
            tenants = tenants.filter(pk=options["tenant"])
        for tenant in tenants:
            try:
                run = services.run_reconciliation(tenant, ReconciliationRun.Trigger.SCHEDULED)
            except services.RunInProgress:
                self.stdout.write(f"{tenant.pk}: a run is already in progress, skipped")
                continue
            self.stdout.write(
                f"{tenant.pk}: {run.pk} {run.status} "
                f"checked={run.checked_count} drift={run.drift_count}"
            )
