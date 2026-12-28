"""N-18: GET /suppliers/{id}/risk-score and /risk-score/history (computed from real data)."""
from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.core.models import RiskCase
from apps.intelligence import risk_score as rs
from tests.factories import (
    make_case,
    make_event,
    make_line,
    make_po,
    make_shipment,
    make_supplier,
    make_user,
)
from tests.helpers import jwt_client

pytestmark = pytest.mark.django_db
API = "/api/v1/suppliers/"
KEYS = {
    "supplier_id", "score", "band", "computed_at", "factors", "missing_factors",
    "evidence_coverage_pct", "missing_inputs", "formula_version", "insufficient_evidence",
    "delta_30d", "rising", "single_source_items",
}


def _case(tenant, supplier, level="HIGH", days_ago=0, alternates=None):
    event = make_event(tenant, supplier=supplier)
    snap = {} if alternates is None else {"alternate_suppliers": alternates}
    case = make_case(tenant, event=event, supplier=supplier, risk_level=level, snapshot=snap)
    RiskCase.objects.filter(pk=case.pk).update(created_at=timezone.now() - timedelta(days=days_ago))
    return case


@pytest.fixture
def viewer(tenant_a):
    return jwt_client(make_user(tenant_a, role="VIEWER", username="vw"))


def _rich_supplier(tenant):
    """On-time 80, quality 3/5, country IN, a late shipment, one disruption, two open items."""
    sup = make_supplier(
        tenant, erp_id="SUP-9", on_time_delivery_pct=Decimal("80"),
        quality_score=Decimal("3.0"), country="IN",
    )
    po = make_po(tenant, supplier=sup, order_date=(timezone.now() - timedelta(days=90)).date())
    make_line(tenant, po=po, item_id="IT-A", item_name="Bolts", qty=5)
    make_line(tenant, po=po, item_id="IT-B", item_name="Nuts", qty=5)
    make_shipment(tenant, po=po, eta=po.expected_date + timedelta(days=4))
    alt = [{"item_id": "IT-A", "supplier_id": "SUP-2"}]
    _case(tenant, sup, "HIGH", days_ago=40, alternates=alt)
    return sup


def test_score_shape_and_values_from_real_data(tenant_a, viewer):
    _rich_supplier(tenant_a)
    r = viewer.get(f"{API}SUP-9/risk-score")
    assert r.status_code == 200, r.content
    body = r.json()
    assert set(body) == KEYS
    assert body["supplier_id"] == "SUP-9" and body["formula_version"] == "rs-1"
    f = {x["key"]: x for x in body["factors"]}
    assert list(f) == list(rs.FACTOR_KEYS)
    delivery = f["DELIVERY_PERFORMANCE"]
    assert delivery["inputs"] == {"on_time_delivery_pct": 80.0, "avg_delay_days": 4.0}
    assert f["DELIVERY_PERFORMANCE"]["value"] == 68  # (100-80)*3 + 4*2
    assert f["DISRUPTION_HISTORY"]["inputs"]["disruptions_12m"] == 1
    assert f["DISRUPTION_HISTORY"]["value"] == 42  # 12 + 75*0.4
    assert f["SINGLE_SOURCE"]["inputs"] == {"single_source_items": 1.0, "total_items": 2.0}
    assert body["single_source_items"] == [
        {"item_id": "IT-B", "item_name": "Nuts", "alternate_count": 0}
    ]
    assert f["QUALITY"]["inputs"]["quality_pass_pct"] == 60.0
    assert f["QUALITY"]["missing_inputs"] == ["defect_ppm"]
    assert f["GEOGRAPHY"]["missing_inputs"] == ["port_dependency_pct"]
    assert sum(x["weight"] for x in body["factors"]) == 100
    total = round(sum(x["contribution"] for x in body["factors"]))
    assert body["score"] == total and body["band"] in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}
    assert body["insufficient_evidence"] is False and body["evidence_coverage_pct"] >= 60
    assert body["missing_inputs"] == ["defect_ppm", "port_dependency_pct"]


def test_same_data_gives_the_same_score(tenant_a, viewer):
    _rich_supplier(tenant_a)
    a = viewer.get(f"{API}SUP-9/risk-score").json()
    b = viewer.get(f"{API}SUP-9/risk-score").json()
    assert (a["score"], a["factors"]) == (b["score"], b["factors"])


def test_more_disruptions_raise_the_score(tenant_a, viewer):
    sup = _rich_supplier(tenant_a)
    before = viewer.get(f"{API}SUP-9/risk-score").json()["score"]
    _case(tenant_a, sup, "CRITICAL", days_ago=5)
    _case(tenant_a, sup, "CRITICAL", days_ago=3)
    assert viewer.get(f"{API}SUP-9/risk-score").json()["score"] > before


def test_thin_data_hides_the_score(tenant_a, viewer):
    # no shipments, no alternate data, unknown country: coverage is below the 60% threshold
    make_supplier(tenant_a, erp_id="SUP-THIN", country="")
    body = viewer.get(f"{API}SUP-THIN/risk-score").json()
    assert body["insufficient_evidence"] is True
    assert body["score"] is None and body["band"] is None and body["delta_30d"] is None
    assert body["rising"] is False
    assert "SINGLE_SOURCE" in body["missing_factors"]


def test_tenant_weights_and_threshold_are_used(tenant_a, viewer):
    _rich_supplier(tenant_a)
    default = viewer.get(f"{API}SUP-9/risk-score").json()
    tenant_a.settings = {
        "risk_score": {
            "weights": {
                "DELIVERY_PERFORMANCE": 100, "DISRUPTION_HISTORY": 0, "SINGLE_SOURCE": 0,
                "GEOGRAPHY": 0, "QUALITY": 0,
            },
            "evidence_coverage_threshold": 10,
        }
    }
    tenant_a.save()
    body = viewer.get(f"{API}SUP-9/risk-score").json()
    assert body["score"] == 68 != default["score"]
    assert [f["weight"] for f in body["factors"]] == [100, 0, 0, 0, 0]


def test_invalid_tenant_weights_fall_back_to_defaults(tenant_a, viewer):
    _rich_supplier(tenant_a)
    tenant_a.settings = {"risk_score": {"weights": {"DELIVERY_PERFORMANCE": 99}}}
    tenant_a.save()
    f = viewer.get(f"{API}SUP-9/risk-score").json()["factors"]
    assert [x["weight"] for x in f] == [30, 20, 20, 15, 15]


def test_rising_when_a_disruption_wave_is_recent(tenant_a, viewer, monkeypatch):
    monkeypatch.setattr(rs, "RISING_DELTA", 10)  # disruptions alone can add at most ~11 points
    sup = _rich_supplier(tenant_a)
    for _ in range(10):
        _case(tenant_a, sup, "CRITICAL", days_ago=2)
    body = viewer.get(f"{API}SUP-9/risk-score").json()
    assert body["delta_30d"] is not None and body["delta_30d"] >= 10 and body["rising"] is True


def test_unknown_and_foreign_suppliers_are_404(tenant_a, tenant_b, viewer):
    make_supplier(tenant_b, erp_id="SUP-FOREIGN")
    for sid in ("SUP-FOREIGN", "SUP-NOPE"):
        r = viewer.get(f"{API}{sid}/risk-score")
        assert r.status_code == 404 and r.json()["error"]["code"] == "NOT_FOUND"
        assert viewer.get(f"{API}{sid}/risk-score/history").status_code == 404


def test_all_roles_can_read_and_anonymous_cannot(tenant_a):
    from rest_framework.test import APIClient

    _rich_supplier(tenant_a)
    for role in ("ADMIN", "PROCUREMENT_MANAGER", "OPS_MANAGER", "VIEWER"):
        c = jwt_client(make_user(tenant_a, role=role, username=f"u.{role}"))
        assert c.get(f"{API}SUP-9/risk-score").status_code == 200
        assert c.get(f"{API}SUP-9/risk-score/history").status_code == 200
    assert APIClient().get(f"{API}SUP-9/risk-score").status_code == 401


# --- history -----------------------------------------------------------------------------------
def test_history_is_weekly_newest_first_and_paginated(tenant_a, viewer):
    _rich_supplier(tenant_a)
    r = viewer.get(f"{API}SUP-9/risk-score/history")
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == rs.HISTORY_WEEKS and body["next"] is None
    rows = body["results"]
    assert set(rows[0]) == {"computed_at", "score", "band", "factors"}
    stamps = [x["computed_at"] for x in rows]
    assert stamps == sorted(stamps, reverse=True)
    page2 = viewer.get(f"{API}SUP-9/risk-score/history?page_size=5&page=3").json()
    assert len(page2["results"]) == 2 and page2["next"] is None and page2["previous"]


def test_history_reflects_cases_as_of_each_week(tenant_a, viewer):
    sup = _rich_supplier(tenant_a)  # one disruption 40 days ago
    for _ in range(3):
        _case(tenant_a, sup, "CRITICAL", days_ago=3)
    rows = viewer.get(f"{API}SUP-9/risk-score/history").json()["results"]

    def disruptions(row):
        return next(f for f in row["factors"] if f["key"] == "DISRUPTION_HISTORY")["inputs"][
            "disruptions_12m"
        ]

    assert disruptions(rows[0]) == 4  # now
    assert disruptions(rows[1]) == 1  # a week ago: only the 40-day-old case existed
    assert disruptions(rows[6]) == 0  # 42 days ago: before every case


def test_history_date_filters_and_validation(tenant_a, viewer):
    _rich_supplier(tenant_a)
    today = timezone.now().date()
    frm = (today - timedelta(days=15)).isoformat()
    r = viewer.get(f"{API}SUP-9/risk-score/history?from={frm}").json()
    assert r["count"] == 3  # now, -7d, -14d
    to = (today - timedelta(days=15)).isoformat()
    assert viewer.get(f"{API}SUP-9/risk-score/history?to={to}").json()["count"] == 9
    bad = viewer.get(f"{API}SUP-9/risk-score/history?from=yesterday")
    assert bad.status_code == 400 and "from" in bad.json()["error"]["details"]
    swapped = viewer.get(f"{API}SUP-9/risk-score/history?from=2026-12-10&to=2026-12-01")
    assert swapped.status_code == 400
