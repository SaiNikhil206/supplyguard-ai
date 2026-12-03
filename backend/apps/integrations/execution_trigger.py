"""ExecutionTrigger that hands an approved action to the Boomi process
SG_Execute_Approved_Action (U-10; WORKFLOW_DESIGN.md s4.4).

Select it with WORKFLOW_EXECUTION_TRIGGER=apps.integrations.execution_trigger.BoomiExecutionTrigger.

Rules (CLAUDE.md s6):
- Nothing is sent unless the execution is RUNNING and has a recorded APPROVE approval; this is
  re-checked here from the database (TC-06). The caller-supplied ExecutionRequest is only
  compared with the database: any mismatch is refused (ExecutionNotApproved).
- The payload sent to Boomi is built from the stored rows (Execution.request_payload, the approval
  and its recommendation), never from the request. The tenant therefore comes from the stored
  execution; Boomi additionally verifies the approval through Django before it writes to the ERP.
- Dispatch is synchronous with its own long read timeout (BOOMI_EXECUTE_TIMEOUT) and is NEVER
  retried: a retry could repeat an ERP write.
- A read timeout / write timeout / read error / remote protocol error or HTTP 504 means "outcome
  unknown, Boomi may still be running": nothing is raised, `execution.dispatch_timeout` is
  audited and the execution stays RUNNING for the Boomi
  callback (POST /internal/executions/<id>/result) to decide.
- Boomi answers HTTP 200 with a JSON `error.code` when it refused or could not verify the run
  (EXECUTION_NOT_VERIFIED, VALIDATION_ERROR, ERP_IN_FLIGHT). That is logged (ids and code only),
  audited as `execution.dispatch_rejected` and the execution state is left unchanged (the Boomi
  callback / the U-11 sweep decide). The body is never logged wholesale.
- Execution dispatch does not use BOOMI_EVENT_PATH (the client is built without it).
- Other failures raise `ExecutionDispatchError` with a sanitised message: no payload, no API key.
- BOOMI_BASE_URL empty -> behaves like the logging stub (nothing is sent). Any other
  misconfiguration raises; it never silently stubs.
"""
import logging
import re

from django.conf import settings
from django.db import transaction

from apps.core.models import Approval, Execution

from .boomi import BoomiError, BoomiNotConfigured, get_boomi_client

logger = logging.getLogger(__name__)

_CODE_RE = re.compile(r"^[A-Za-z0-9_]{1,40}$")
_REASON_RE = re.compile(r"^[A-Za-z0-9_:.\- ]{1,60}$")


class ExecutionDispatchError(Exception):
    """Dispatch to Boomi failed. The message holds the error class and status only."""


class ExecutionNotApproved(ExecutionDispatchError):
    """Refused: no APPROVE approval / execution not dispatchable / request differs from the
    database (TC-06)."""


def _payload(exe, request) -> dict:
    """Built from locked database rows only. Only the correlation id (a trace id) comes from
    the request."""
    approval = exe.approval
    return {
        "execution_id": exe.pk,
        "tenant_id": exe.tenant_id,
        "risk_case_id": approval.risk_case_id,
        "approval_id": approval.pk,
        "recommendation_id": approval.recommendation_id,
        "option_type": approval.recommendation.option_type,
        "proposed_action": exe.request_payload,
        "correlation_id": request.correlation_id,
        "attempt": exe.retry_count + 1,
    }


def _refuse(request, reason):
    logger.error("execution dispatch refused: %s (%s)", request.execution_id, reason)
    raise ExecutionNotApproved("Execution has no APPROVE approval or is not dispatchable.")


def _load_approved(request) -> dict:
    """Re-check TC-06 against the database and return the payload built from the locked rows."""
    with transaction.atomic():
        exe = (
            Execution.objects.select_for_update(of=("self",))
            .select_related("approval__recommendation")
            .filter(pk=request.execution_id, tenant_id=request.tenant_id)
            .first()
        )
        if exe is None:
            _refuse(request, "unknown execution")
        approval = exe.approval
        if approval.decision != Approval.Decision.APPROVE:
            _refuse(request, "not approved")
        if exe.status != Execution.Status.RUNNING:
            _refuse(request, "not running")
        mismatches = [
            name
            for name, stored, given in (
                ("approval_id", approval.pk, request.approval_id),
                ("risk_case_id", approval.risk_case_id, request.risk_case_id),
                ("recommendation_id", approval.recommendation_id, request.recommendation_id),
                ("option_type", approval.recommendation.option_type, request.option_type),
                ("attempt", exe.retry_count + 1, request.attempt),
            )
            if stored != given
        ]
        if mismatches:
            _refuse(request, "request differs from database: " + ",".join(mismatches))
        return _payload(exe, request)


class BoomiExecutionTrigger:
    def trigger(self, request) -> None:
        payload = _load_approved(request)
        try:
            client = get_boomi_client(
                timeout_read=settings.BOOMI_EXECUTE_TIMEOUT,
                max_retries=0,
                for_publish=False,
                total_timeout=settings.BOOMI_EXECUTE_TIMEOUT + settings.BOOMI_TIMEOUT_CONNECT + 5,
            )
        except BoomiNotConfigured as exc:
            if (settings.BOOMI_BASE_URL or "").strip():  # misconfigured, not merely unset
                logger.error("execution dispatch not possible: boomi misconfigured")
                raise ExecutionDispatchError(f"Boomi dispatch not possible: {exc}") from None
            from apps.workflow.hooks import StubExecutionTrigger

            logger.info("boomi not configured: execution %s dispatch stubbed", request.execution_id)
            StubExecutionTrigger().trigger(request)
            return
        try:
            status, body = client.post_json_detailed(
                settings.BOOMI_EXECUTE_PATH,
                payload,
                request.correlation_id,
                idempotency_key=payload["execution_id"],
                api_key=getattr(settings, "BOOMI_EXECUTE_API_KEY", "") or None,
            )
        except BoomiNotConfigured as exc:  # unsafe BOOMI_EXECUTE_PATH
            raise ExecutionDispatchError(f"Boomi dispatch not possible: {exc}") from None
        except BoomiError as exc:
            if exc.outcome_unknown or exc.status == 504:
                self._outcome_unknown(request, payload, exc)
                return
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
            payload["execution_id"], status, payload["attempt"], request.correlation_id,
        )
        self._check_rejection_body(request, payload, status, body)

    @staticmethod
    def _check_rejection_body(request, payload, status, body) -> None:
        """Boomi answers 200 with {"error": {"code", "details": {"reason"}}} when it did not run
        the action. Keep only a validated code and reason; never the body."""
        error = body.get("error") if isinstance(body, dict) else None
        if not isinstance(error, dict):
            return
        code = error.get("code")
        if not isinstance(code, str) or not _CODE_RE.match(code):
            code = "UNKNOWN"
        details = error.get("details")
        reason = details.get("reason") if isinstance(details, dict) else None
        if not isinstance(reason, str) or not _REASON_RE.match(reason):
            reason = None
        logger.warning(
            "execution dispatch rejected by boomi execution=%s code=%s reason=%s attempt=%s "
            "correlation_id=%s",
            request.execution_id, code, reason, payload["attempt"], request.correlation_id,
        )
        _safe_audit(
            "execution.dispatch_rejected", request, payload,
            {"code": code, "reason": reason, "http_status": status},
        )

    @staticmethod
    def _outcome_unknown(request, payload, exc) -> None:
        reason = "outcome_unknown" if exc.outcome_unknown else f"http_{exc.status}"
        logger.warning(
            "execution dispatch outcome unknown execution=%s reason=%s attempt=%s "
            "correlation_id=%s",
            request.execution_id, reason, payload["attempt"], request.correlation_id,
        )
        _safe_audit("execution.dispatch_timeout", request, payload, {"reason": reason})


def _safe_audit(action, request, payload, extra) -> None:
    """Audit write that only logs on failure: an audit problem must never turn an unknown
    outcome into a failed execution."""
    try:
        from apps.workflow.hooks import _audit

        _audit(
            action,
            "Execution",
            payload["execution_id"],
            payload["tenant_id"],
            request.correlation_id,
            {
                "execution_id": payload["execution_id"],
                "risk_case_id": payload["risk_case_id"],
                "approval_id": payload["approval_id"],
                "attempt": payload["attempt"],
                **extra,
            },
        )
    except Exception:
        logger.exception("audit write %s failed for execution %s", action, request.execution_id)
