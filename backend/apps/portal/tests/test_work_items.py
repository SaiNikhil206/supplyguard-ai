"""GET /me/work-items (FR-10, R-24): role filtering, tenant scoping, document window."""

from datetime import date, timedelta

import pytest
from rest_framework.test import APIClient

from apps.core.models import RiskCase
from apps.lifecycle.models import StageRequest, SupplierDocument, SupplierLifecycle
from tests.factories import (
    make_approval,
    make_case,
    make_event,
    make_execution,
    make_rec,
    make_supplier,
    make_user,
)
from tests.helpers import api_key_client, jwt_client

pytestmark = pytest.mark.django_db

URL = "/api/v1/me/work-items"
TODAY = date(2026, 12, 2)


@pytest.fixture(autouse=True)
def _pin_today(settings):
    settings.LIFECYCLE_TODAY = TODAY.isoformat()


def _case(tenant, status, **kw):
    supplier = make_supplier(tenant)
    return make_case(tenant, make_event(tenant, supplier), status=status, **kw)


def _doc(tenant, days, supplier=None, doc_type="INSURANCE"):
    return SupplierDocument.objects.create(
        tenant=tenant,
        supplier=supplier or make_supplier(tenant),
        doc_type=doc_type,
        expires_on=None if days is None else TODAY + timedelta(days=days),
    )


def _stage_request(tenant, requested_by=None, **kw):
    return StageRequest.objects.create(
        tenant=tenant,
        supplier=make_supplier(tenant),
        from_stage="QUALIFICATION",
        to_stage="ACTIVE",
        requested_by=requested_by,
        **kw,
    )


def _seed(tenant):
    """One item of every source for a tenant."""
    pending = _case(tenant, RiskCase.Status.PENDING_APPROVAL, title="Plant fire")
    make_rec(tenant, pending)
    failed = _case(tenant, RiskCase.Status.EXECUTION_FAILED)
    request = _stage_request(tenant, make_user(tenant))
    doc = _doc(tenant, 10)
    return pending, failed, request, doc


def _get(tenant, role="PROCUREMENT_MANAGER", query="", user=None):
    client = jwt_client(user or make_user(tenant, role=role))
    response = client.get(URL + query)
    assert response.status_code == 200, response.content
    return response.json()


def _ids(body):
    return [i["id"] for i in body["results"]]


@pytest.mark.parametrize("role", ["PROCUREMENT_MANAGER", "ADMIN"])
def test_deciders_get_approvals_failures_stage_requests_and_documents(tenant_a, role):
    pending, failed, request, doc = _seed(tenant_a)
    body = _get(tenant_a, role)
    assert _ids(body) == [
        f"CASE_NEEDS_APPROVAL:{pending.id}",
        f"EXECUTION_FAILED:{failed.id}",
        f"STAGE_REQUEST:{request.id}",
        f"DOCUMENT_EXPIRING:{doc.id}",
    ]
    assert body["count"] == 4
    assert body["counts_by_kind"] == {
        "CASE_NEEDS_APPROVAL": 1,
        "EXECUTION_FAILED": 1,
        "STAGE_REQUEST": 1,
        "DOCUMENT_EXPIRED": 0,
        "DOCUMENT_EXPIRING": 1,
        "RISK_ALERT": 0,
    }


@pytest.mark.parametrize("role", ["VIEWER", "OPS_MANAGER"])
def test_non_deciders_get_no_approval_items_or_counts(tenant_a, role):
    *_, doc = _seed(tenant_a)
    body = _get(tenant_a, role)
    assert _ids(body) == [f"DOCUMENT_EXPIRING:{doc.id}"]
    counts = body["counts_by_kind"]
    assert counts["CASE_NEEDS_APPROVAL"] == 0
    assert counts["EXECUTION_FAILED"] == 0
    assert counts["STAGE_REQUEST"] == 0
    assert _get(tenant_a, role, "?kind=CASE_NEEDS_APPROVAL")["results"] == []


def test_item_shape(tenant_a):
    pending = _case(tenant_a, RiskCase.Status.PENDING_APPROVAL, title="Plant fire")
    rec = make_rec(tenant_a, pending)
    item = _get(tenant_a)["results"][0]
    assert item == {
        "id": f"CASE_NEEDS_APPROVAL:{pending.id}",
        "kind": "CASE_NEEDS_APPROVAL",
        "title": "Approval needed: Plant fire",
        "severity": "HIGH",
        "entity_type": "RiskCase",
        "entity_id": pending.id,
        "due_at": None,
        "waiting_since": rec.created_at.isoformat().replace("+00:00", "Z"),
        "route": f"/risk/{pending.id}",
    }


def test_lifecycle_items_link_to_their_tab(tenant_a):
    _stage_request(tenant_a)
    _doc(tenant_a, 5)
    routes = {i["kind"]: i["route"] for i in _get(tenant_a)["results"]}
    assert routes == {
        "STAGE_REQUEST": "/lifecycle?tab=approvals",
        "DOCUMENT_EXPIRING": "/lifecycle?tab=documents",
    }


def test_document_window_is_30_days_inclusive(tenant_a):
    at_30 = _doc(tenant_a, 30)
    at_today = _doc(tenant_a, 0)
    yesterday = _doc(tenant_a, -1)
    _doc(tenant_a, 31)
    _doc(tenant_a, None)  # missing: no date, no item
    body = _get(tenant_a, "VIEWER")
    assert _ids(body) == [
        f"DOCUMENT_EXPIRED:{yesterday.id}",
        f"DOCUMENT_EXPIRING:{at_today.id}",  # waiting longer than the 30-day one
        f"DOCUMENT_EXPIRING:{at_30.id}",
    ]
    last = body["results"][-1]
    assert last["due_at"] == "2027-01-01T00:00:00Z"
    assert last["waiting_since"] == "2026-12-02T00:00:00Z"
    assert last["severity"] is None


def test_offboarded_supplier_documents_are_hidden(tenant_a):
    supplier = make_supplier(tenant_a)
    SupplierLifecycle.objects.create(tenant=tenant_a, supplier=supplier, stage="OFFBOARDED")
    _doc(tenant_a, 5, supplier)
    assert _get(tenant_a)["results"] == []


def test_own_and_decided_stage_requests_are_hidden(tenant_a):
    manager = make_user(tenant_a, role="PROCUREMENT_MANAGER")
    _stage_request(tenant_a, manager)
    _stage_request(tenant_a, status="REJECTED")
    unknown_requester = _stage_request(tenant_a, None)
    assert _ids(_get(tenant_a, user=manager)) == [f"STAGE_REQUEST:{unknown_requester.id}"]


def test_closed_case_with_a_failed_execution_is_not_an_item(tenant_a):
    closed = _case(tenant_a, RiskCase.Status.CLOSED)
    approval = make_approval(tenant_a, make_rec(tenant_a, closed))
    make_execution(tenant_a, approval, status="FAILED", error_class="TRANSIENT")
    assert _get(tenant_a)["results"] == []


def test_other_tenant_rows_never_appear(tenant_a, tenant_b):
    _seed(tenant_b)
    body = _get(tenant_a, "ADMIN")
    assert body["results"] == []
    assert sum(body["counts_by_kind"].values()) == 0
    assert _get(tenant_a, "ADMIN", "?tenant=TEN-B")["results"] == []


def test_kind_filter_is_repeatable_and_keeps_all_counts(tenant_a):
    pending, _, _, doc = _seed(tenant_a)
    body = _get(tenant_a, query="?kind=CASE_NEEDS_APPROVAL&kind=DOCUMENT_EXPIRING")
    assert _ids(body) == [f"CASE_NEEDS_APPROVAL:{pending.id}", f"DOCUMENT_EXPIRING:{doc.id}"]
    assert body["count"] == 2
    assert body["counts_by_kind"]["EXECUTION_FAILED"] == 1
    assert _get(tenant_a, query="?kind=RISK_ALERT")["results"] == []


def test_pagination(tenant_a):
    for _ in range(3):
        _doc(tenant_a, 3)
    first = _get(tenant_a, query="?page_size=2")
    second = _get(tenant_a, query="?page_size=2&page=2")
    assert first["count"] == 3 and first["next"] and not first["previous"]
    assert len(set(_ids(first) + _ids(second))) == 3


def test_unknown_kind_is_400(tenant_a):
    client = jwt_client(make_user(tenant_a))
    response = client.get(URL + "?kind=NOPE")
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_system_key_is_403_and_anonymous_is_401(tenant_a):
    assert api_key_client(tenant_a).get(URL).status_code == 403
    assert APIClient().get(URL).status_code == 401
