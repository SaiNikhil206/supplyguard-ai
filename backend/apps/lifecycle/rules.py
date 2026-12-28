"""Pure lifecycle rules shared by the services, the scorecard and the agent (no DB access)."""

from datetime import date, timedelta

from .models import DocumentType, Stage

# Documents a supplier must hold (valid, not expiring) before it can be qualified or activated.
# Mirrors REQUIRED_DOCUMENT_TYPES in frontend/src/features/lifecycle/types.ts.
REQUIRED_DOCUMENTS = (
    DocumentType.ISO_9001,
    DocumentType.INSURANCE,
    DocumentType.TAX_CERT,
    DocumentType.NDA,
)
EXPIRING_WINDOW_DAYS = 30

CHECKLIST = (
    ("OPEN_POS_CLOSED", "Open purchase orders closed"),
    ("FINAL_PAYMENT", "Final payment made"),
    ("ACCESS_REVOKED", "System access revoked"),
    ("DOCUMENTS_ARCHIVED", "Documents archived"),
    ("ERP_VENDOR_BLOCKED", "ERP vendor blocked"),
)
CHECKLIST_LABELS = dict(CHECKLIST)

# Legal moves of a stage request: Prospect/Onboarding -> Qualified -> Active.
_NEXT = {
    Stage.PROSPECT: Stage.QUALIFICATION,
    Stage.ONBOARDING: Stage.QUALIFICATION,
    Stage.QUALIFICATION: Stage.ACTIVE,
}


def next_stage_for(stage: str) -> str | None:
    nxt = _NEXT.get(stage)
    return nxt.value if nxt else None


def document_status(expires_on: date | None, today: date) -> str:
    if expires_on is None:
        return "MISSING"
    if expires_on < today:
        return "EXPIRED"
    if expires_on <= today + timedelta(days=EXPIRING_WINDOW_DAYS):
        return "EXPIRING"
    return "VALID"


def grade_for(score: int) -> str:
    return "A" if score >= 92 else "B" if score >= 85 else "C" if score >= 75 else "D"
