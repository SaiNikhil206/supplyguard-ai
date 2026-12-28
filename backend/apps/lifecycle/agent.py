"""Supplier Lifecycle agent (N-17): suggests the next stage and flags qualification gaps.

Same backend switch as the risk agents (`AGENT_BACKEND`, apps.intelligence.agents.config), but no
LLM is needed: `none`, `mock`, `boomi` and `claude` all run the deterministic rules below, so the
agent is free, offline and testable. The answer names the backend that produced it.

The agent only SUGGESTS. It never changes a stage: a move still needs a stage request and a
second person's approval (services.decide_stage_request).
"""

from apps.core.models import RiskCase
from apps.intelligence.agents.config import backend_name

from . import services
from .models import Stage, StageRequest
from .rules import next_stage_for
from .scorecard import build_scorecard, load_inputs

AGENT_NAME = "supplier_lifecycle"


def _gap(item):
    severity = {"EXPIRED": "HIGH", "MISSING": "HIGH", "EXPIRING": "MEDIUM"}[item["status"]]
    return {**item, "severity": severity}


def suggest(tenant, supplier) -> dict:
    on = services.today()
    stage = services.current_stage(supplier)
    check = services.document_check(tenant, supplier, on)
    gaps = [_gap(i) for i in services.failing_documents(check)]
    card = build_scorecard(supplier, load_inputs(tenant, [supplier.pk]), on)
    open_cases = RiskCase.objects.filter(
        tenant=tenant, supplier=supplier, risk_level__in=("HIGH", "CRITICAL")
    ).exclude(status__in=("RECOVERED", "CLOSED"))
    pending = StageRequest.objects.filter(
        tenant=tenant, supplier=supplier, status=StageRequest.Status.PENDING
    ).first()
    rationale, action, suggested = [], "NONE", None

    if stage in (Stage.PROSPECT, Stage.ONBOARDING, Stage.QUALIFICATION):
        target = next_stage_for(stage)
        if pending:
            action, suggested = "AWAIT_DECISION", pending.to_stage
            rationale.append(f"Stage request {pending.pk} is waiting for a second approver.")
        elif gaps:
            action = "FIX_DOCUMENTS"
            rationale.append(
                f"{len(gaps)} required document(s) are not valid; approval of a move to "
                f"{target} would be refused."
            )
        else:
            action, suggested = "REQUEST_STAGE", target
            rationale.append(f"All required documents are valid; ready to request {target}.")
    elif stage in (Stage.ACTIVE, Stage.UNDER_REVIEW):
        if card["grade"] == "D" or open_cases.exists():
            action, suggested = "REVIEW", Stage.UNDER_REVIEW.value
            if card["grade"] == "D":
                rationale.append(f"Scorecard grade is D ({card['overall_score']}/100).")
            if open_cases.exists():
                rationale.append(f"{open_cases.count()} open high or critical risk case(s).")
            if gaps and any(g["status"] in ("EXPIRED", "MISSING") for g in gaps):
                action = "CONSIDER_OFFBOARDING" if card["grade"] == "D" else "REVIEW"
                rationale.append("Required documents are expired or missing.")
        elif gaps:
            action = "FIX_DOCUMENTS"
            rationale.append("Required documents are expired, missing or expiring soon.")
        else:
            rationale.append("No gaps found; keep the supplier active.")
    elif stage == Stage.OFFBOARDING:
        open_pos = services.open_po_count(tenant, supplier)
        action = "CONTINUE_OFFBOARDING"
        rationale.append(
            f"{open_pos} purchase order(s) still open." if open_pos else "No open purchase orders."
        )
    else:
        rationale.append("Supplier is offboarded; nothing to do.")

    return {
        "agent": AGENT_NAME,
        "backend": backend_name(),
        "supplier_id": supplier.erp_id,
        "current_stage": stage,
        "suggested_stage": suggested,
        "action": action,
        "gaps": gaps,
        "scorecard": {"grade": card["grade"], "overall_score": card["overall_score"]},
        "rationale": rationale,
        "requires_human_approval": True,
    }
