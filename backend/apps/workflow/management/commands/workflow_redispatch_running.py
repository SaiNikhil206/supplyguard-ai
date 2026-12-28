"""Re-dispatch Executions stuck RUNNING (Boomi call timed out or its result callback was lost).

Safe because the dispatch is idempotent end to end: same attempt (retry_count is not touched),
the Boomi process checks the execution is RUNNING with that attempt, and the ERP replays on
Idempotency-Key = execution id.
"""
import logging
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.audit import record
from apps.core.models import Execution, RiskCase
from apps.workflow.services import SYSTEM, dispatch_execution

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = "Re-dispatch RUNNING executions (EXECUTING cases) older than --min-age seconds."

    def add_arguments(self, parser):
        parser.add_argument("--min-age", type=int, default=120)
        parser.add_argument("--max", type=int, default=20)

    def handle(self, *args, **options):
        now = timezone.now()
        cutoff = now - timedelta(seconds=options["min_age"])
        stuck = (
            Execution.objects.filter(
                status=Execution.Status.RUNNING,
                approval__risk_case__status=RiskCase.Status.EXECUTING,
                started_at__lte=cutoff,
            )
            .select_related("approval__risk_case")
            .order_by("started_at")[: options["max"]]
        )
        count = 0
        for exe in list(stuck):
            case = exe.approval.risk_case
            try:
                record(
                    SYSTEM,
                    "execution.redispatched",
                    exe,
                    correlation_id=case.correlation_id,
                    data={
                        "attempt": exe.retry_count + 1,
                        "age_seconds": int((now - exe.started_at).total_seconds()),
                    },
                )
                dispatch_execution(exe.pk, exe.tenant_id, case.correlation_id)
                count += 1
            except Exception:
                logger.exception("redispatch failed for execution %s", exe.pk)
        self.stdout.write(f"redispatched {count} execution(s)")
