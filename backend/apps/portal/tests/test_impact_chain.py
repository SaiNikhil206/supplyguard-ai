from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from apps.core.models import RiskCase
from tests.factories import make_affected, make_case, make_event, make_supplier, make_user
from tests.helpers import api_key_client, jwt_client

pytestmark = pytest.mark.django_db

LEVELS = ["EVENT", "SUPPLIER", "PURCHASE_ORDER", "ITEM", "LOCATION", "CUSTOMER_ORDER"]


def url(case_id):
    return f"/api/v1/risk-cases/{case_id}/impact-chain"


@pytest.fixture
def client_a(tenant_a):
    return jwt_client(make_user(tenant_a, role="VIEWER"))


def _case(tenant, exposure="300.00", impact=None):
    sup = make_supplier(tenant)
    case = make_case(tenant, make_event(tenant, sup), exposure_amount=Decimal(exposure))
    make_affected(
        tenant,
        case,
        po_id="PO-1",
        item_id="I-1",
        item_name="Bolt",
        exposure_amount=Decimal("100.00"),
        shortage=True,
    )
    make_affected(
        tenant,
        case,
        po_id="PO-1",
        item_id="I-2",
        item_name="Nut",
        exposure_amount=Decimal("50.00"),
        inventory_coverage_days=Decimal("9.00"),
    )
    make_affected(
        tenant,
        case,
        po_id="PO-2",
        item_id="I-1",
        item_name="Bolt",
        exposure_amount=Decimal("150.00"),
        shortage=True,
    )
    if impact:
        RiskCase.objects.filter(pk=case.pk).update(impact=impact)
    return RiskCase.objects.get(pk=case.pk)


def by_level(body):
    return {lv["level"]: lv for lv in body["levels"]}


def test_happy_path_shape(client_a, tenant_a):
    impact = {
        "inventory_coverage": [
            {"item_id": "I-1", "location_id": "DC-1", "available_qty": 0, "coverage_days": "0.00"},
            {"item_id": "I-2", "location_id": "DC-1", "available_qty": 40, "coverage_days": "8.00"},
            {"item_id": "I-9", "location_id": "DC-9", "available_qty": 5, "coverage_days": "1.00"},
        ]
    }
    case = _case(tenant_a, impact=impact)
    resp = client_a.get(url(case.id))
    assert resp.status_code == 200
    body = resp.json()
    assert body["case_id"] == case.id and body["generated_at"]
    assert body["total_exposure"] == {"amount": "300.00", "currency": "USD"}
    assert [lv["level"] for lv in body["levels"]] == LEVELS
    lv = by_level(body)
    assert lv["EVENT"]["nodes"][0]["id"] == case.event.event_id
    assert lv["SUPPLIER"]["nodes"][0]["label"] == case.supplier.name
    pos = {n["id"]: n for n in lv["PURCHASE_ORDER"]["nodes"]}
    assert pos["PO-1"]["exposure"] == {"amount": "150.00", "currency": "USD"}
    assert pos["PO-1"]["status"] == "SHORTAGE" and pos["PO-1"]["link_id"] == "PO-1"
    assert pos["PO-1"]["meta"]["due_date"] == "2026-12-01"
    items = {n["id"]: n for n in lv["ITEM"]["nodes"]}
    assert items["I-1"]["parent_ids"] == ["PO-1", "PO-2"]
    assert items["I-1"]["exposure"]["amount"] == "250.00"
    locs = {n["id"]: n for n in lv["LOCATION"]["nodes"]}
    assert list(locs) == ["DC-1"]  # DC-9 holds an unaffected item
    assert locs["DC-1"]["exposure"] is None and locs["DC-1"]["missing"]
    assert locs["DC-1"]["parent_ids"] == ["I-1", "I-2"]


def test_customer_orders_unavailable(client_a, tenant_a):
    body = client_a.get(url(_case(tenant_a).id)).json()
    co = by_level(body)["CUSTOMER_ORDER"]
    assert co["available"] is False and co["nodes"] == []
    assert co["unavailable_reason"] == "no customer-order data in the ERP model"


def test_location_level_stated_unavailable_without_coverage(client_a, tenant_a):
    loc = by_level(client_a.get(url(_case(tenant_a).id)).json())["LOCATION"]
    assert loc["available"] is False and loc["unavailable_reason"] and loc["nodes"] == []


def test_totals_match(client_a, tenant_a):
    chk = client_a.get(url(_case(tenant_a, "300.00").id)).json()["exposure_check"]
    assert chk["matches"] is True
    assert chk["gap"]["amount"] == "0.00" and chk["node_sum"]["amount"] == "300.00"


def test_totals_gap(client_a, tenant_a):
    body = client_a.get(url(_case(tenant_a, "420.50").id)).json()
    chk = body["exposure_check"]
    assert body["total_exposure"]["amount"] == "420.50"
    assert chk["matches"] is False
    assert chk["node_sum"]["amount"] == "300.00" and chk["gap"]["amount"] == "120.50"


def test_other_currency_row_not_summed(client_a, tenant_a):
    case = _case(tenant_a)
    make_affected(
        tenant_a,
        case,
        po_id="PO-3",
        item_id="I-3",
        currency="EUR",
        exposure_amount=Decimal("999.00"),
    )
    body = client_a.get(url(case.id)).json()
    po3 = {n["id"]: n for n in by_level(body)["PURCHASE_ORDER"]["nodes"]}["PO-3"]
    assert po3["exposure"] is None and po3["missing"]
    assert body["exposure_check"]["node_sum"]["amount"] == "300.00"


def test_case_without_supplier_or_pos_states_it(client_a, tenant_a):
    case = make_case(tenant_a, make_event(tenant_a, None), supplier=None)
    lv = by_level(client_a.get(url(case.id)).json())
    assert lv["SUPPLIER"]["available"] is False and lv["SUPPLIER"]["unavailable_reason"]
    assert lv["PURCHASE_ORDER"]["available"] is False and lv["ITEM"]["available"] is False


def test_foreign_id_same_404_as_unknown(client_a, tenant_a, tenant_b):
    foreign = _case(tenant_b)
    r1 = client_a.get(url(foreign.id))
    r2 = client_a.get(url("RC-999999"))
    assert r1.status_code == r2.status_code == 404
    e1, e2 = r1.json()["error"], r2.json()["error"]
    e1.pop("correlation_id"), e2.pop("correlation_id")  # per-request
    assert e1 == e2 and e1["code"] == "NOT_FOUND"


@pytest.mark.parametrize("role", ["ADMIN", "PROCUREMENT_MANAGER", "OPS_MANAGER", "VIEWER"])
def test_every_user_role_can_read(tenant_a, role):
    case = _case(tenant_a)
    assert jwt_client(make_user(tenant_a, role=role)).get(url(case.id)).status_code == 200


def test_system_key_forbidden_and_unauthenticated_401(tenant_a):
    case = _case(tenant_a)
    assert api_key_client(tenant_a).get(url(case.id)).status_code == 403
    assert APIClient().get(url(case.id)).status_code == 401


def test_read_only(client_a, tenant_a):
    case = _case(tenant_a)
    assert client_a.post(url(case.id), {}, format="json").status_code == 405
    assert client_a.delete(url(case.id)).status_code == 405


def test_query_count_bounded(client_a, tenant_a, django_assert_max_num_queries):
    small = _case(tenant_a)
    big = _case(tenant_a)
    for i in range(20):
        make_affected(tenant_a, big, po_id=f"PO-X{i}", item_id=f"I-X{i}")
    client_a.get(url(small.id))  # warm caches (auth, tenant)
    with django_assert_max_num_queries(8):
        assert client_a.get(url(big.id)).status_code == 200


def test_event_and_supplier_roll_up_descendants(client_a, tenant_a):
    case = _case(tenant_a, "999.00")  # case total differs from node sum (300.00)
    lv = by_level(client_a.get(url(case.id)).json())
    for name in ("EVENT", "SUPPLIER"):
        node = lv[name]["nodes"][0]
        assert node["exposure"] == {"amount": "300.00", "currency": "USD"}
        assert node["status"] == "SHORTAGE" and node["missing"] == []


def test_rollup_null_when_descendant_missing(client_a, tenant_a):
    case = _case(tenant_a)
    make_affected(
        tenant_a, case, po_id="PO-3", item_id="I-3", currency="EUR", exposure_amount=Decimal("9.00")
    )
    lv = by_level(client_a.get(url(case.id)).json())
    for name in ("EVENT", "SUPPLIER"):
        node = lv[name]["nodes"][0]
        assert node["exposure"] is None and node["missing"]


def test_rollup_unknown_without_pos(client_a, tenant_a):
    case = make_case(tenant_a)
    lv = by_level(client_a.get(url(case.id)).json())
    for name in ("EVENT", "SUPPLIER"):
        node = lv[name]["nodes"][0]
        assert node["status"] == "UNKNOWN" and node["exposure"] is None and node["missing"]
