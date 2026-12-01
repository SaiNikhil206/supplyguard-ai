"""ExecutionTrigger that hands an approved action to the Boomi process
SG_Execute_Approved_Action (U-10; WORKFLOW_DESIGN.md s4.4).

Select it with WORKFLOW_EXECUTION_TRIGGER=apps.integrations.execution_trigger.BoomiExecutionTrigger.

Rules (CLAUDE.md s6):
- Nothing is sent unless the execution has a recorded APPROVE approval and is PENDING/RUNNING
  (re-checked here from the database, TC-06).
- Returns as soon as Boomi acknowledges (2xx); the result comes back through
  POST /internal/executions/<id>/result.
- Failures raise `ExecutionDispatchError` with a sanitised message: no payload, no API key.
- BOOMI_BASE_URL empty -> behaves like the logging stub (nothing is sent).
- The tenant is never sent as a credential: Boomi derives it from the API key / the payload
  validated by the gateway; the payload's tenant_id is informational.
"""
import logging

from django.conf import settings

from apps.core.models import Approval, Execution

from .boomi import BoomiError, BoomiNotConfigured, get_boomi_client

logger = logging.getLogger(__name__)


class ExecutionDispatchError(Exception):
    """Dispatch to Boomi failed. The message holds the error class and status only."""


class ExecutionNotApproved(ExecutionDispatchError):
    """Refused: no APPROVE approval / execution not in a dispatchable state (TC-06)."""


def _payload(request) -> dict:
    return {
        "execution_id": request.execution_id,
        "tenant_id": request.tenant_id,
        "risk_case_id": request.risk_case_id,
        "approval_id": request.approval_id,
        "recommendation_id": request.recommendation_id,
        "option_type": request.option_type,
        "proposed_action": request.proposed_action,
        "correlation_id": request.correlation_id,
        "attempt": request.attempt,
    }


class BoomiExecutionTrigger:
    def trigger(self, request) -> None:
        self._check_approved(request)
        try:
            client = get_boomi_client(
                api_key=getattr(settings, "BOOMI_EXECUTE_API_KEY", "") or None
            )
        except BoomiNotConfigured:
            from apps.workflow.hooks import StubExecutionTrigger

            logger.info("boomi not configured: execution %s dispatch stubbed", request.execution_id)
            StubExecutionTrigger().trigger(request)
            return
        try:
            status = client.post_json(
                settings.BOOMI_EXECUTE_PATH,
                _payload(request),
                request.correlation_id,
                idempotency_key=request.execution_id,
            )
        except BoomiError as exc:
            logger.warning(
                "execution dispatch failed execution=%s kind=%s status=%s attempts=%s "
                "correlation_id=%s",
                request.execution_id, exc.kind, exc.status, exc.attempts, request.correlation_id,
            )
            raise ExecutionDispatchError(
                f"Boomi dispatch failed: kind={exc.kind} status={exc.status} "
                f"attempts={exc.attempts}"
            ) from None
        logger.info(
            "execution dispatched execution=%s status=%s attempt=%s correlation_id=%s",
            request.execution_id, status, request.attempt, request.correlation_id,
        )

    @staticmethod
    def _check_approved(request) -> None:
        exe = (
            Execution.objects.select_related("approval")
            .filter(pk=request.execution_id, tenant_id=request.tenant_id)
            .first()
        )
        if (
            exe is None
            or exe.approval.decision != Approval.Decision.APPROVE
            or exe.approval_id != request.approval_id
            or exe.status not in (Execution.Status.PENDING, Execution.Status.RUNNING)
        ):
            logger.error("execution dispatch refused: %s not approved", request.execution_id)
            raise ExecutionNotApproved("Execution has no APPROVE approval or is not dispatchable.")
