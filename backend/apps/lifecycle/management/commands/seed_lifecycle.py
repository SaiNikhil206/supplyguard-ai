"""`manage.py seed_lifecycle [--tenant TEN-ACME]`: lifecycle demo data for existing suppliers.

Run after `load_seed`. Idempotent. Document expiries are relative to today
(or LIFECYCLE_TODAY when set).
"""

from django.core.management.base import BaseCommand, CommandError

from apps.lifecycle.seed import seed_tenant, showcase_summary
from apps.tenants.models import Tenant


class Command(BaseCommand):
    help = "Seed supplier lifecycle stages, documents and offboardings for a tenant."

    def add_arguments(self, parser):
        parser.add_argument("--tenant", default="TEN-ACME")

    def handle(self, *args, **opts):
        tenant = Tenant.objects.filter(pk=opts["tenant"]).first()
        if tenant is None:
            raise CommandError(f"Unknown tenant {opts['tenant']!r}; run load_seed first.")
        stats = seed_tenant(tenant)
        self.stdout.write(f"seeded {tenant.pk}: {stats}; documents: {showcase_summary(tenant)}")
