"""Opt-in ExecutionTrigger that finishes an approved case without Boomi (N-20).

    WORKFLOW_EXECUTION_TRIGGER=apps.integrations.erp_execution.DjangoErpExecutionTrigger

It does what the Boomi process SG_Execute_Approved_Action does, in-process: apply the approved
action through the same service as `PATCH /api/v1/erp/purchase-orders/{id}` (the execution id is
the Idempotency-Key, so a retry replays instead of writing twice), re-read the PO to verify the
change, then `record_execution_result`. The production path stays Uday's BoomiExecutionTrigger
(apps/integrations/execution_trigger.py); this one is for demos, tests and an ERP_PROVIDER=django
setup without a Boomi runtime.

A case only becomes RECOVERED after the re-read confirms the change. Actions that change no
purchase order (INVENTORY_TRANSFER) or cannot be applied are recorded as FAILED / BUSINESS with a
clear text, never as a success.
"""

from __future__ import annotations

import logging
from datetime import date

from rest_framework.exceptions import ValidationError

from apps.core.models import Approval, Execution
from apps.workflow.services import record_execution_result

from . import erp_store as store
from .erp_views import PoChangeSerializer
from .executions import sanitize_error

logger = logging.getLogger(__name__)

EXECUTABLE = {"ALTERNATE_SUPPLIER", "SPLIT_ORDER", "REVISED_SCHEDULE"}


class _Refused(Exception):
    def __init__(self, error_class: str, message: str, status: int | None = None):
        super().__init__(message)
        self.error_class, self.message, self.status = error_class, message, status


def _change_from(exe: Execution, option_type: str) -> tuple[str, dict]:
    if option_type not in EXECUTABLE:
        raise _Refused(
            Execution.ErrorClass.BUSINESS,
            f"option_type {option_type} does not change a purchase order; "
            "the ERP write API cannot apply it",
        )
    action = exe.request_payload if isinstance(exe.request_payload, dict) else {}
    po_id, raw = action.get("po_id"), action.get("change")
    if not isinstance(po_id, str) or not store.PO_ID_RE.match(po_id) or not isinstance(raw, dict):
        raise _Refused(Execution.ErrorClass.VALIDATION, "proposed_action has no po_id and change")
    picked = {k: raw[k] for k in store.CHANGE_FIELDS if raw.get(k) is not None}
    if not picked:
        raise _Refused(Execution.ErrorClass.VALIDATION, "proposed_action.change is empty")
    return po_id, picked


def _verify(po_id: str, change: dict, tenant_id: str, outcome: dict) -> None:
    """Re-read from the ERP tables and compare with what was asked (TC-07)."""
    new_date: date | None = change.get("expected_date")
    new_sup, qty = change.get("supplier_id"), change.get("qty")
    iso = new_date.isoformat() if new_date else None
    target_id = po_id
    if outcome["change_type"] == "SPLIT":
        created = (outcome.get("created_po") or {}).get("po_id")
        if not created:
            raise _Refused(Execution.ErrorClass.BUSINESS, "ERP change not verified: no new PO")
        target_id = created
    po = store.get_po(tenant_id, target_id)
    problems = []
    if new_sup and po["supplier_id"] != new_sup:
        problems.append(f"supplier expected {new_sup}, found {po['supplier_id']}")
    if iso:
        late = [ln["line_no"] for ln in po["lines"] if ln["due_date"] != iso]
        if late or po["expected_date"] != iso:
            problems.append(f"due_date expected {iso}, found {po['expected_date']}")
    if outcome["change_type"] == "SPLIT":
        moved = sum(ln["qty"] for ln in po["lines"])
        if moved != qty or po.get("split_from_po_id") != po_id:
            problems.append(f"split quantity expected {qty}, found {moved}")
    if problems:
        raise _Refused(
            Execution.ErrorClass.BUSINESS, "ERP change not verified: " + "; ".join(problems)
        )


class DjangoErpExecutionTrigger:
    def trigger(self, request) -> None:
        exe = (
            Execution.objects.select_related("approval__recommendation")
            .filter(pk=request.execution_id, tenant_id=request.tenant_id)
            .first()
        )
        approval = exe.approval if exe else None
        if (
            exe is None
            or exe.status != Execution.Status.RUNNING
            or approval.decision != Approval.Decision.APPROVE
            or approval.pk != request.approval_id
        ):
            logger.error("erp execution refused: %s not dispatchable", request.execution_id)
            raise RuntimeError("Execution has no APPROVE approval or is not dispatchable.")
        error_class, error, status, payload = None, None, None, None
        try:
            po_id, picked = _change_from(exe, approval.recommendation.option_type)
            serializer = PoChangeSerializer(data=picked)
            try:
                serializer.is_valid(raise_exception=True)
            except ValidationError:
                raise _Refused(
                    Execution.ErrorClass.VALIDATION, "proposed_action.change is not valid"
                ) from None
            change = {k: v for k, v in serializer.validated_data.items() if v is not None}
            change["approval_id"] = approval.pk
            change["reason"] = (
                f"SupplyGuard {approval.risk_case_id} {approval.recommendation.option_type}"
            )
            result = store.apply_change(
                exe.tenant,
                po_id,
                change,
                exe.pk,
                correlation_id=request.correlation_id,
                actor="SYSTEM",
            )
            status = result.status
            if result.status != 200:
                err = result.body.get("error", {})
                raise _Refused(
                    Execution.ErrorClass.VALIDATION
                    if result.status == 400
                    else Execution.ErrorClass.BUSINESS,
                    f"ERP refused the change: {err.get('message', result.status)}",
                    result.status,
                )
            _verify(po_id, change, exe.tenant_id, result.body)
            payload = {
                "verified": True,
                "change_type": result.body["change_type"],
                "po_id": po_id,
                "created_po_id": (result.body.get("created_po") or {}).get("po_id"),
                "replayed": result.replayed,
            }
        except _Refused as refused:
            error_class, error, status = refused.error_class, refused.message, refused.status
        outcome = "FAILED" if error_class else "SUCCEEDED"
        record_execution_result(
            exe,
            outcome=outcome,
            attempt=request.attempt,
            error_class=error_class,
            error=sanitize_error(error),
            response_status=status,
            response_payload=payload,
            actor="SYSTEM",
            correlation_id=request.correlation_id,
        )
