"""My work inbox (FR-10, R-24). Items are derived from source rows on every read, never stored.

PROPOSED: docs/proposals/2026-12-enhancement/API_CONTRACT_CHANGES.md section H, pending
Nikhil + Uday sign-off. Every query is filtered by the caller's tenant.

RISK_ALERT is an accepted kind that yields nothing yet: there is no alert model (section D).
"""

from datetime import UTC, date, datetime, time, timedelta

from django.db.models import Max, Min, Q

from apps.accounts.permissions import ADMIN, PROCUREMENT_MANAGER
from apps.core.models import Execution, Recommendation, RiskCase
from apps.lifecycle import services as lifecycle_services
from apps.lifecycle.models import Stage, StageRequest, SupplierDocument
from apps.lifecycle.rules import EXPIRING_WINDOW_DAYS, document_status

KINDS = (
    "CASE_NEEDS_APPROVAL",
    "EXECUTION_FAILED",
    "STAGE_REQUEST",
    "DOCUMENT_EXPIRED",
    "DOCUMENT_EXPIRING",
    "RISK_ALERT",
)
DECIDER_ROLES = (ADMIN, PROCUREMENT_MANAGER)
# Same wording as DOC_LABEL in the frontend (the model choices have no labels).
_DOC_LABELS = {
    "ISO_9001": "ISO 9001",
    "INSURANCE": "Insurance",
    "TAX_CERT": "Tax certificate",
    "NDA": "NDA",
    "ESG": "ESG declaration",
    "BANK_DETAILS": "Bank details",
}
_SEVERITY_RANK = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}


def _midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=UTC)


def _item(kind, entity_type, entity_id, *, title, waiting_since, route, severity=None, due_at=None):
    return {
        "id": f"{kind}:{entity_id}",
        "kind": kind,
        "title": title,
        "severity": severity,
        "entity_type": entity_type,
        "entity_id": entity_id,
        "due_at": due_at,
        "waiting_since": waiting_since,
        "route": route,
    }


def _supplier_name(case) -> str:
    return case.supplier.name if case.supplier else "unknown supplier"


def _case_item(kind, case, prefix, since):
    title = case.title or f"{case.id} ({_supplier_name(case)})"
    return _item(
        kind,
        "RiskCase",
        case.id,
        title=f"{prefix}: {title}",
        severity=case.risk_level,
        waiting_since=since or case.updated_at,
        route=f"/risk/{case.id}",
    )


def _cases(tenant, status):
    return RiskCase.objects.filter(tenant=tenant, status=status).select_related("supplier")


def _approval_items(tenant):
    cases = list(_cases(tenant, RiskCase.Status.PENDING_APPROVAL))
    # Waiting since the current round's options were written.
    ready = {
        (r["risk_case_id"], r["round"]): r["since"]
        for r in Recommendation.objects.filter(tenant=tenant, risk_case__in=cases)
        .order_by()
        .values("risk_case_id", "round")
        .annotate(since=Min("created_at"))
    }
    return [
        _case_item("CASE_NEEDS_APPROVAL", c, "Approval needed", ready.get((c.id, c.analysis_round)))
        for c in cases
    ]


def _failed_items(tenant):
    # The CASE status decides: a failed execution stays FAILED after its case is closed.
    cases = list(_cases(tenant, RiskCase.Status.EXECUTION_FAILED))
    failed = {
        r["approval__risk_case_id"]: r["since"]
        for r in Execution.objects.filter(
            tenant=tenant, approval__risk_case__in=cases, status=Execution.Status.FAILED
        )
        .order_by()
        .values("approval__risk_case_id")
        .annotate(since=Max("finished_at"))
    }
    return [_case_item("EXECUTION_FAILED", c, "Execution failed", failed.get(c.id)) for c in cases]


def _stage_request_items(tenant, user):
    pending = (
        StageRequest.objects.filter(tenant=tenant, status=StageRequest.Status.PENDING)
        # not `.exclude(requested_by=user)`: that would also drop rows with no requester
        .filter(Q(requested_by__isnull=True) | ~Q(requested_by=user.pk))
        .select_related("supplier")
    )
    return [
        _item(
            "STAGE_REQUEST",
            "StageRequest",
            r.id,
            title=f"Stage request: {r.supplier.name} to {Stage(r.to_stage).label}",
            waiting_since=r.created_at,
            route="/lifecycle?tab=approvals",
        )
        for r in pending
    ]


def _document_items(tenant):
    today = lifecycle_services.today()
    documents = (
        SupplierDocument.objects.filter(
            tenant=tenant,
            expires_on__isnull=False,
            expires_on__lte=today + timedelta(days=EXPIRING_WINDOW_DAYS),
        )
        .exclude(supplier__lifecycle__stage=Stage.OFFBOARDED)
        .select_related("supplier")
    )
    items = []
    for doc in documents:
        expired = document_status(doc.expires_on, today) == "EXPIRED"
        kind = "DOCUMENT_EXPIRED" if expired else "DOCUMENT_EXPIRING"
        word = "expired" if expired else "expires"
        since = (
            doc.expires_on + timedelta(days=1)
            if expired
            else doc.expires_on - timedelta(days=EXPIRING_WINDOW_DAYS)
        )
        items.append(
            _item(
                kind,
                "SupplierDocument",
                doc.id,
                title=(
                    f"{_DOC_LABELS.get(doc.doc_type, doc.doc_type)} for {doc.supplier.name} "
                    f"{word} on {doc.expires_on.isoformat()}"
                ),
                due_at=_midnight(doc.expires_on),
                waiting_since=_midnight(since),
                route="/lifecycle?tab=documents",
            )
        )
    return items


def build_work_items(tenant, user) -> list[dict]:
    """All items for this user's role, most urgent first (kind, severity, longest waiting)."""
    items = _document_items(tenant)
    if user.role in DECIDER_ROLES:
        items += _approval_items(tenant)
        items += _failed_items(tenant)
        items += _stage_request_items(tenant, user)
    items.sort(
        key=lambda i: (
            KINDS.index(i["kind"]),
            _SEVERITY_RANK.get(i["severity"], len(_SEVERITY_RANK)),
            i["waiting_since"],
            i["id"],
        )
    )
    return items
