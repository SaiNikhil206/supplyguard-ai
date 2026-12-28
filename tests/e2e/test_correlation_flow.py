"""N-08 offline proof: the Boomi correlation contract end to end (mock ERP -> snapshot -> Django).

`boomi_stand_in.run_correlation` plays SG_Disruption_Correlate (BUILD_SPEC sections 3, 4, 6); the
ERP is the real mock-erp FastAPI app (in-process TestClient), Django is the real
`POST /api/v1/internal/risk-cases` with a SYSTEM API key minted by the test.

Run from the repo root:  python -m pytest -c tests/e2e/pytest.ini tests/e2e
Settings (pytest.ini): AGENT_BACKEND=mock, AGENT_RUN_SYNC=1, OFFLINE_CORRELATION=0 so that this
test, not Django's offline shortcut, is the one that creates the case. The last test turns
OFFLINE_CORRELATION on and checks that the shortcut produces the same numbers.
"""

from __future__ import annotations

import json
import re
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import call_command
from fastapi.testclient import TestClient
from rest_framework.test import APIClient

from boomi_stand_in import CorrelationError, run_correlation

ROOT = Path(__file__).resolve().parents[2]
SCENARIOS = ROOT / "data" / "scenarios"
EVENTS = "/api/v1/events/disruptions"
BUDGET_SECONDS = 10.0

# transaction=True so the on_commit analysis trigger (mock agents, AGENT_RUN_SYNC) really runs
pytestmark = pytest.mark.django_db(transaction=True, serialized_rollback=True)


def scenario(name: str) -> dict:
    return json.loads((SCENARIOS / f"{name}.json").read_text(encoding="utf-8"))


@pytest.fixture
def erp():
    from app.main import app, store

    store.reset()
    yield TestClient(app)
    store.reset()


@pytest.fixture
def acme(db):
    call_command("load_seed", stdout=StringIO())
    from apps.tenants.models import Tenant

    return Tenant.objects.get(id="TEN-ACME")


def system_client(tenant) -> APIClient:
    """Test-only SYSTEM key for the tenant (the real key lives only in the Boomi UI)."""
    out = StringIO()
    call_command("create_api_key", tenant=tenant.id, label="e2e", stdout=out)
    raw = re.search(r"sgk_[A-Za-z0-9_-]{40}", out.getvalue()).group(0)
    client = APIClient()
    client.credentials(HTTP_X_API_KEY=raw)
    return client


@pytest.fixture
def django(acme):
    return system_client(acme)


def intake(django, event: dict):
    """Django must know the event first (the Boomi process is triggered after intake)."""
    r = django.post(EVENTS, event, format="json")
    assert r.status_code in (200, 202), r.content
    return r


def case_of(outcome):
    from apps.core.models import RiskCase

    return RiskCase.objects.get(pk=outcome.risk_case_id)


# --------------------------------------------------------------------------- demo (N-08 box 1)
def test_demo_creates_case_with_po_1001_and_po_1002(erp, django):
    sc = scenario("demo")
    intake(django, sc["event"])
    out = run_correlation(sc["event"], erp, django)

    assert out.outcome == "CASE_CREATED" and out.http == 201
    assert out.seconds < BUDGET_SECONDS, f"correlation took {out.seconds:.2f}s"
    assert out.body["exposure"] == sc["expected"]["exposure"] == {"amount": "491400.00",
                                                                  "currency": "INR"}
    assert out.body["affected_po_count"] == 2
    assert out.body["correlation_id"] == sc["event"]["correlation_id"]

    case = case_of(out)
    impact = case.impact
    assert impact["evaluated_po_ids"] == sc["expected"]["evaluated_po_ids"]
    assert impact["affected_po_ids"] == ["PO-1001", "PO-1002"]
    assert list(case.affected_pos.order_by("po_id").values_list("po_id", flat=True)) == [
        "PO-1001", "PO-1002"]
    assert impact["qualified_alternate_supplier_ids"] == sc["expected"][
        "qualified_alternate_supplier_ids"]

    # read pattern of the four SG_Sub_Get_* calls: supplier, POs, then once per distinct item
    # (PO-1003 is evaluated but not affected; its item ITM-502 is still read: N-08 reads all open lines)
    assert out.calls == [("supplier", "SUP-1008"), ("purchase_orders", "SUP-1008"),
                         ("inventory", "ITM-501"), ("inventory", "ITM-502"),
                         ("alternates", "ITM-501"), ("alternates", "ITM-502")]
    # snapshot allowed keys only (spec 4.2); no envelope fields leaked
    assert set(out.snapshot) == {"captured_at", "supplier", "purchase_orders", "inventory",
                                 "alternate_suppliers"}
    assert out.snapshot["captured_at"].endswith("Z")
    assert len(out.snapshot["purchase_orders"]) == 3
    assert not any("count" in row or "correlation_id" in row
                   for key in ("inventory", "alternate_suppliers") for row in out.snapshot[key])
    # mock agents (AGENT_BACKEND=mock, AGENT_RUN_SYNC=1) took the case on to approval
    case.refresh_from_db()
    assert case.status == "PENDING_APPROVAL"


# --------------------------------------------------------------------------- TC-03 (box 2)
def test_tc03_all_open_pos_evaluated_five_affected(erp, django):
    sc = scenario("tc03_multiple_open_pos")
    intake(django, sc["event"])
    out = run_correlation(sc["event"], erp, django)

    assert out.outcome == "CASE_CREATED"
    assert out.seconds < BUDGET_SECONDS, f"correlation took {out.seconds:.2f}s"
    assert len(out.snapshot["purchase_orders"]) == 6  # all open POs of SUP-1020 fetched
    assert out.body["affected_po_count"] == 5
    assert out.body["exposure"] == {"amount": "537649.00", "currency": "INR"}

    impact = case_of(out).impact
    assert impact["evaluated_po_ids"] == sc["expected"]["evaluated_po_ids"]  # PO-1007..PO-1012
    assert len(impact["evaluated_po_ids"]) == 6
    assert impact["affected_po_ids"] == sc["expected"]["affected_po_ids"]
    assert impact["affected_item_ids"] == sc["expected"]["affected_item_ids"]

    # one inventory + one alternates read per DISTINCT item, not per PO line
    items = sorted({ln["item_id"] for p in out.snapshot["purchase_orders"] for ln in p["lines"]})
    assert set(sc["expected"]["affected_item_ids"]) <= set(items)
    assert [c for c in out.calls if c[0] == "inventory"] == [("inventory", i) for i in items]
    assert [c for c in out.calls if c[0] == "alternates"] == [("alternates", i) for i in items]


# --------------------------------------------------------------------------- duplicate event
def test_duplicate_event_returns_case_exists_same_case(erp, django):
    from apps.core.models import RiskCase

    sc = scenario("tc09_duplicate_event")
    event = sc["event"]
    intake(django, event)
    first = run_correlation(event, erp, django)
    second = run_correlation(event, erp, django)  # redelivered message

    assert first.outcome == "CASE_CREATED" and first.http == 201
    assert second.outcome == "CASE_EXISTS" and second.http == 200
    assert second.risk_case_id == first.risk_case_id
    assert RiskCase.objects.filter(event__event_id=event["event_id"]).count() == 1


# --------------------------------------------------------------------------- unknown supplier
def test_unknown_supplier_tc02_event_already_flagged_at_intake(erp, django):
    """TC-02: Django flags the event at intake, so a (re)delivery gets 409 and no case."""
    from apps.core.models import RiskCase

    event = scenario("tc02_unknown_supplier")["event"]
    intake(django, event)
    out = run_correlation(event, erp, django)

    assert out.calls == [("supplier", event["supplier_id"])]  # ERP NOT_FOUND: no PO/item reads
    assert out.snapshot["supplier"] is None and out.snapshot["purchase_orders"] == []
    assert out.outcome == "EVENT_FLAGGED" and out.http == 409
    assert not RiskCase.objects.exists()


def test_supplier_not_found_in_erp_flags_event_then_409(erp, django):
    """Spec shape 8: ERP NOT_FOUND -> supplier null -> 200 {flagged:true}; a repeat gives 409."""
    from apps.core.models import RiskCase

    event = scenario("demo")["event"]
    intake(django, event)
    gone = ErpDown(erp, "/erp/suppliers", 404, "NOT_FOUND")
    first = run_correlation(event, gone, django)
    assert first.calls == [("supplier", "SUP-1008")]
    assert first.outcome == "FLAGGED" and first.http == 200
    assert first.body["risk_case_id"] is None and first.body["flagged"] is True

    again = run_correlation(event, gone, django)
    assert again.outcome == "EVENT_FLAGGED" and again.http == 409
    assert not RiskCase.objects.exists()


# --------------------------------------------------------------------------- ERP errors (path A)
class ErpDown:
    """Stands in for the ERP when a sub-process gets an error document (spec section 1)."""

    def __init__(self, real, fail_on: str, status: int, code: str):
        self.real, self.fail_on, self.status, self.code = real, fail_on, status, code

    def get(self, url, **kw):
        if self.fail_on in url:
            body = {"error": {"code": self.code, "message": "boom", "details": {},
                              "correlation_id": kw["headers"]["X-Correlation-ID"]}}
            return type("R", (), {"status_code": self.status, "json": lambda s: body})()
        return self.real.get(url, **kw)


@pytest.mark.parametrize(
    ("fail_on", "status", "code", "err_class"),
    [
        ("/erp/purchase-orders", 502, "DOWNSTREAM_ERROR", "DOWNSTREAM"),
        ("/erp/inventory", 504, "DOWNSTREAM_TIMEOUT", "TRANSIENT"),
        ("/erp/alternate-suppliers", 400, "VALIDATION_ERROR", "VALIDATION"),
        ("/erp/suppliers", 502, "DOWNSTREAM_ERROR", "DOWNSTREAM"),
    ],
)
def test_erp_error_document_aborts_run_without_django_call(erp, django, fail_on, status, code,
                                                           err_class):
    from apps.core.models import RiskCase

    sc = scenario("demo")
    intake(django, sc["event"])
    with pytest.raises(CorrelationError) as exc:
        run_correlation(sc["event"], ErpDown(erp, fail_on, status, code), django)
    assert (exc.value.path, exc.value.err_class, exc.value.code) == ("A", err_class, code)
    assert exc.value.cid == sc["event"]["correlation_id"]
    assert not RiskCase.objects.exists()  # no partial snapshot reaches Django (D5)

    # redelivery once the ERP is back creates exactly one case (the process is retry-safe)
    out = run_correlation(sc["event"], erp, django)
    assert out.outcome == "CASE_CREATED"
    assert RiskCase.objects.count() == 1


def test_empty_inventory_and_alternates_are_data_not_errors(erp, django):
    """TC-05 input side: an empty list is a normal answer; the case is still created."""
    sc = scenario("tc05_no_alternates")
    intake(django, sc["event"])
    out = run_correlation(sc["event"], erp, django)
    assert out.outcome == "CASE_CREATED"
    assert out.snapshot["alternate_suppliers"] == []


def test_malformed_event_is_rejected_before_any_call(erp, django):
    sc = scenario("demo")
    bad = {**sc["event"], "tenant_id": "acme"}
    with pytest.raises(CorrelationError) as exc:
        run_correlation(bad, erp, django)
    assert (exc.value.path, exc.value.err_class) == ("E3", "VALIDATION")


# --------------------------------------------------------------------------- Django rejections
def test_wrong_api_key_is_auth_error_no_retry(erp, acme):
    sc = scenario("demo")
    bad = APIClient()
    bad.credentials(HTTP_X_API_KEY="sgk_" + "x" * 40)
    with pytest.raises(CorrelationError) as exc:
        run_correlation(sc["event"], erp, bad)
    assert (exc.value.path, exc.value.err_class) == ("B", "AUTH")


def test_unknown_event_in_django_is_not_found(erp, django):
    """Event never went through Django intake: 404, final (spec 4.5)."""
    sc = scenario("demo")
    with pytest.raises(CorrelationError) as exc:
        run_correlation(sc["event"], erp, django)
    assert (exc.value.path, exc.value.err_class, exc.value.code) == ("B", "NOT_FOUND",
                                                                      "NOT_FOUND")


# --------------------------------------------------------------------------- offline shortcut
def test_offline_correlation_matches_the_boomi_path(erp, django, monkeypatch):
    """OFFLINE_CORRELATION=1 (Django builds the snapshot from the seed on intake) must give the
    same case numbers as the Boomi path, otherwise the offline demo and the real one diverge."""
    import uuid

    from apps.core.models import RiskCase

    sc = scenario("demo")
    intake(django, sc["event"])
    boomi_case = case_of(run_correlation(sc["event"], erp, django))
    want = (boomi_case.exposure_amount, boomi_case.impact["affected_po_ids"], boomi_case.risk_score)

    second = {**sc["event"], "event_id": "EVT-000124", "correlation_id": str(uuid.uuid4())}
    monkeypatch.setenv("OFFLINE_CORRELATION", "1")
    intake(django, second)  # intake itself correlates now (no Boomi configured)
    offline = RiskCase.objects.get(event__event_id="EVT-000124")

    assert (offline.exposure_amount, offline.impact["affected_po_ids"], offline.risk_score) == want
