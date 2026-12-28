"""N-20 follow-up: PO change over POST (same path as PATCH) and the test controls
/erp/_requests, /erp/_reset, /erp/_chaos (404 unless ERP_TEST_ENDPOINTS, SYSTEM only)."""

from __future__ import annotations

import time
from datetime import date

import pytest
from django.core.management import call_command

from apps.audit.models import AuditEvent
from apps.core.models import ErpIdempotencyKey, PurchaseOrder, RiskCase
from tests.factories import make_user
from tests.helpers import api_key_client, jwt_client
from tests.test_n20_erp_api import NEW_DATE, URL, approve, hdr, patch, world

pytestmark = pytest.mark.django_db


@pytest.fixture
def client(tenant_a):
    return api_key_client(tenant_a)


@pytest.fixture
def controls(settings):
    settings.ERP_TEST_ENDPOINTS = True


def post(client, tenant, po_id, body, key="K-1"):
    return client.post(f"{URL}/purchase-orders/{po_id}", body, format="json", **hdr(tenant, key))


# --- POST = PATCH ------------------------------------------------------------------------------
def test_post_changes_a_po_like_patch(tenant_a, client):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    r = post(client, tenant_a, "PO-910000", body, key="EXE-P")
    assert r.status_code == 200 and r.json()["change_type"] == "RESCHEDULE"
    # the same key as PATCH is the same change: replayed, not applied twice
    again = patch(client, tenant_a, "PO-910000", body, key="EXE-P")
    assert again.status_code == 200 and again["Idempotent-Replayed"] == "true"
    assert again.json() == r.json()
    assert ErpIdempotencyKey.objects.filter(key="EXE-P").count() == 1
    assert AuditEvent.objects.filter(action="erp.purchase_order.changed").count() == 1
    # key reuse with another request, and the approval gate, hold for POST too
    other = {**body, "expected_date": "2027-03-01"}
    assert post(client, tenant_a, "PO-910000", other, key="EXE-P").status_code == 409
    assert post(client, tenant_a, "PO-910000", chg, key="NEW").status_code == 422
    no_key = client.post(f"{URL}/purchase-orders/PO-910000", body, format="json", **hdr(tenant_a))
    assert no_key.status_code == 400


def test_post_needs_a_system_key_and_the_tenant_header(tenant_a, tenant_b, client):
    world(tenant_a)
    path = f"{URL}/purchase-orders/PO-910000"
    assert client.post(path, {}, format="json", HTTP_IDEMPOTENCY_KEY="k").status_code == 400
    assert client.post(path, {}, format="json", **hdr(tenant_b, "k")).status_code == 403
    admin = jwt_client(make_user(tenant_a, role="ADMIN"))
    assert admin.post(path, {}, format="json", **hdr(tenant_a, "k")).status_code == 403


# --- test controls ---------------------------------------------------------------------------
def test_controls_are_404_when_off_and_system_only_when_on(tenant_a, client, settings):
    world(tenant_a)
    settings.ERP_TEST_ENDPOINTS = False
    for method, path in (("get", "_requests"), ("post", "_reset"), ("post", "_chaos")):
        r = getattr(client, method)(f"{URL}/{path}", **hdr(tenant_a))
        assert r.status_code == 404, path
    settings.ERP_TEST_ENDPOINTS = True
    admin = jwt_client(make_user(tenant_a, role="ADMIN"))
    for method, path in (("get", "_requests"), ("post", "_reset"), ("post", "_chaos")):
        assert getattr(admin, method)(f"{URL}/{path}", **hdr(tenant_a)).status_code == 403
        assert getattr(client, method)(f"{URL}/{path}").status_code == 400  # needs X-Tenant-ID
    assert client.get(f"{URL}/_requests", **hdr(tenant_a)).status_code == 200


def test_nothing_is_logged_while_off(tenant_a, client, settings):
    world(tenant_a)
    settings.ERP_TEST_ENDPOINTS = False
    client.get(f"{URL}/inventory", **hdr(tenant_a))
    settings.ERP_TEST_ENDPOINTS = True
    assert client.get(f"{URL}/_requests", **hdr(tenant_a)).json()["count"] == 0


def test_request_log_shows_writes_for_tc06_and_tc07(tenant_a, tenant_b, client, controls):
    world(tenant_a)
    world(tenant_b, 920000)
    other = api_key_client(tenant_b)
    other.get(f"{URL}/inventory", **hdr(tenant_b))  # another tenant's call is never shown
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    patch(client, tenant_a, "PO-910000", body, key="EXE-L")
    patch(client, tenant_a, "PO-910000", body, key="EXE-L")
    client.get(f"{URL}/purchase-orders/PO-910000", **hdr(tenant_a))
    post(client, tenant_a, "PO-910000", {"expected_date": "2027-02-02"}, key="EXE-M")  # POST too
    rows = client.get(f"{URL}/_requests", **hdr(tenant_a)).json()["results"]
    assert [(r["method"], r["status"]) for r in rows] == [
        ("PATCH", 200),
        ("PATCH", 200),
        ("GET", 200),
        ("POST", 422),
    ]
    assert rows[0]["write_applied"] is True and "replayed" not in rows[0]
    assert rows[1]["write_applied"] is False and rows[1]["replayed"] is True
    assert rows[0]["po_id"] == "PO-910000" and rows[0]["idempotency_key"] == "EXE-L"
    assert {r["tenant_id"] for r in rows} == {tenant_a.id}
    # filters, as in mock-erp
    q = lambda **p: client.get(f"{URL}/_requests", p, **hdr(tenant_a)).json()["results"]  # noqa: E731
    assert len(q(method="patch")) == 2 and len(q(po_id="PO-910000")) == 4
    assert [r["method"] for r in q(method="POST")] == ["POST"]  # the method as received
    assert len(q(path_contains="inventory")) == 0
    text = str(rows)
    assert "sgk_" not in text and "X-Api-Key" not in text
    # TC-06: a PO that was never written has no PATCH entry
    assert not [r for r in q(method="PATCH", po_id="PO-1024")]


def test_chaos_500_and_timeout_then_idempotent_retry(tenant_a, client, controls, monkeypatch):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    r = client.post(f"{URL}/_chaos", {"mode": "500"}, format="json", **hdr(tenant_a))
    assert r.json() == {"mode": "500", "delay_seconds": None}
    r = patch(client, tenant_a, "PO-910000", body, key="EXE-C")
    assert r.status_code == 500 and r.json()["error"]["code"] == "INTERNAL_ERROR"
    assert PurchaseOrder.objects.get(erp_id="PO-910000").last_change is None
    assert not ErpIdempotencyKey.objects.filter(key="EXE-C").exists()  # the key stays free
    slept = []
    monkeypatch.setattr(time, "sleep", slept.append)
    r = client.post(
        f"{URL}/_chaos", {"mode": "timeout", "delay_seconds": 7}, format="json", **hdr(tenant_a)
    )
    assert r.json() == {"mode": "timeout", "delay_seconds": 7.0}
    assert patch(client, tenant_a, "PO-910000", body, key="EXE-C").status_code == 200
    assert slept == [7.0]  # hung first, then applied
    again = patch(client, tenant_a, "PO-910000", body, key="EXE-C")
    assert again["Idempotent-Replayed"] == "true"
    off = client.post(f"{URL}/_chaos", {"mode": "off"}, format="json", **hdr(tenant_a))
    assert off.json()["mode"] == "off"
    for bad in ({"mode": "x"}, {"mode": "500", "delay_seconds": -1}, {"mode": "off", "x": 1}, {}):
        assert client.post(f"{URL}/_chaos", bad, format="json", **hdr(tenant_a)).status_code == 400


def test_chaos_is_per_tenant(tenant_a, tenant_b, client, controls):
    world(tenant_a)
    world(tenant_b, 920000)
    client.post(f"{URL}/_chaos", {"mode": "500"}, format="json", **hdr(tenant_a))
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_b, "PO-920000", chg)}
    r = patch(api_key_client(tenant_b), tenant_b, "PO-920000", body, key="K-B")
    assert r.status_code == 200


def test_reset_restores_only_the_callers_erp_tables(tenant_a, tenant_b, client, controls):
    call_command("load_seed", verbosity=0)  # real seed: TEN-ACME and TEN-GLOBEX style tenants
    from apps.tenants.models import Tenant

    acme = Tenant.objects.get(pk="TEN-ACME")
    others = Tenant.objects.exclude(pk__in=["TEN-ACME", tenant_a.pk, tenant_b.pk]).first()
    acme_client = api_key_client(acme)
    h = {"HTTP_X_TENANT_ID": "TEN-ACME"}
    po = acme_client.get(f"{URL}/purchase-orders/PO-1001", **h).json()
    sup = po["supplier_id"]
    alt = acme_client.get(f"{URL}/alternate-suppliers", **h).json()["results"][0]
    seed_count = PurchaseOrder.objects.filter(tenant=acme).count()
    # a change in ACME, a change in the other seed tenant, a case + audit row of ACME
    line_item = po["lines"][0]["item_id"]
    host = next(
        p
        for p in acme_client.get(f"{URL}/purchase-orders", {"status": "OPEN"}, **h).json()[
            "results"
        ]
        if len(p["lines"]) == 1
        and p["supplier_id"] != alt["supplier_id"]
        and p["lines"][0]["item_id"] == alt["item_id"]
        and p["lines"][0]["qty"] > 5
    )
    change = {"supplier_id": alt["supplier_id"], "qty": 5}
    aid = approve(acme, host["po_id"], change)
    r = acme_client.patch(
        f"{URL}/purchase-orders/{host['po_id']}",
        {**change, "approval_id": aid},
        format="json",
        HTTP_IDEMPOTENCY_KEY="EXE-R",
        **h,
    )
    assert (
        r.status_code == 200 and PurchaseOrder.objects.filter(tenant=acme).count() == seed_count + 1
    )
    other_before = list(
        PurchaseOrder.objects.filter(tenant=others).values_list("erp_id", "expected_date")
    )
    PurchaseOrder.objects.filter(tenant=others).update(expected_date=date(2031, 1, 1))
    cases, audits = RiskCase.objects.count(), AuditEvent.objects.count()
    r = acme_client.post(f"{URL}/_reset", **h)
    assert r.status_code == 200 and r.json()["status"] == "reset"
    assert r.json()["counts"]["purchase_orders"] == seed_count
    assert PurchaseOrder.objects.filter(tenant=acme).count() == seed_count
    assert acme_client.get(f"{URL}/_requests", **h).json()["count"] == 0
    back = acme_client.get(f"{URL}/purchase-orders/{host['po_id']}", **h).json()
    assert "last_change" not in back and back["lines"][0]["qty"] == host["lines"][0]["qty"]
    assert not ErpIdempotencyKey.objects.filter(tenant=acme).exists()
    # untouched: the other tenant's ERP rows (even its edits), cases, approvals, audit
    assert (
        set(PurchaseOrder.objects.filter(tenant=others).values_list("expected_date", flat=True))
        == {date(2031, 1, 1)}
        and other_before
    )
    assert RiskCase.objects.count() == cases
    assert AuditEvent.objects.count() >= audits
    assert acme_client.get(f"{URL}/suppliers/{sup}", **h).status_code == 200
    assert line_item


def test_reset_makes_a_used_approval_usable_again(controls):
    call_command("load_seed", verbosity=0)
    from apps.tenants.models import Tenant

    acme = Tenant.objects.get(pk="TEN-ACME")
    c = api_key_client(acme)
    h = {"HTTP_X_TENANT_ID": "TEN-ACME"}
    po = c.get(f"{URL}/purchase-orders/PO-1001", **h).json()
    change = {"expected_date": "2027-02-01"}
    aid = approve(acme, "PO-1001", change)
    body = {**change, "approval_id": aid}

    def send(key):
        return c.patch(
            f"{URL}/purchase-orders/PO-1001", body, format="json", HTTP_IDEMPOTENCY_KEY=key, **h
        )

    assert send("K-1").status_code == 200
    again = send("K-2")
    assert again.status_code == 422
    assert again.json()["error"]["details"]["reason"] == "APPROVAL_ALREADY_USED"
    assert c.post(f"{URL}/_reset", **h).status_code == 200
    back = c.get(f"{URL}/purchase-orders/PO-1001", **h).json()
    assert back["expected_date"] == po["expected_date"]  # data is back at seed
    assert send("K-3").status_code == 200  # so the approval can be used again
