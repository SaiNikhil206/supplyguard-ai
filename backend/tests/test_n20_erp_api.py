"""N-20: ERP API under /api/v1/erp/ (auth, tenant scope, approval gate, idempotency, audit),
the ERP adapter provider setting, erp-status, and the opt-in execution trigger."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest

from apps.audit.models import AuditEvent
from apps.core.models import (
    AlternateSupplier,
    ErpIdempotencyKey,
    Execution,
    PurchaseOrder,
    Recommendation,
    RiskCase,
)
from apps.integrations import erp, erp_store
from apps.workflow import services
from tests.factories import (
    make_approval,
    make_line,
    make_po,
    make_rec,
    make_supplier,
    make_user,
)
from tests.helpers import api_key_client, jwt_client
from tests.workflow_support import case_in, fake_triggers  # noqa: F401

pytestmark = pytest.mark.django_db
URL = "/api/v1/erp"
S = RiskCase.Status
NEW_DATE = "2027-01-15"


def world(tenant, base=910000):
    """SUP-<base+1> holds PO-<base> (one line, qty 100, price 10); SUP-<base+2> is a qualified
    alternate (price 12), SUP-<base+3> an unqualified one. Ids far above the factories' counter."""
    sup = make_supplier(tenant, erp_id=f"SUP-{base + 1}")
    alt = make_supplier(tenant, erp_id=f"SUP-{base + 2}")
    bad = make_supplier(tenant, erp_id=f"SUP-{base + 3}")
    po = make_po(tenant, sup, erp_id=f"PO-{base}", amount=Decimal("1000.00"))
    make_line(
        tenant,
        po,
        line_no=1,
        item_id="ITM-1",
        qty=100,
        unit_price=Decimal("10.0000"),
        due_date=date(2026, 12, 1),
    )
    for supplier, qualified, price in ((alt, True, "12.0000"), (bad, False, "9.0000")):
        AlternateSupplier.objects.create(
            tenant=tenant,
            item_id="ITM-1",
            supplier_erp_id=supplier.erp_id,
            qualified=qualified,
            lead_time_days=3,
            unit_price=Decimal(price),
            currency=tenant.currency,
            capacity=500,
        )
    return po, sup, alt, bad


def approve(
    tenant,
    po_id,
    change,
    *,
    status=Recommendation.Status.APPROVED,
    decision="APPROVE",
    option="REVISED_SCHEDULE",
):
    case = case_in(tenant, S.APPROVED)
    rec = make_rec(
        tenant,
        case,
        status=status,
        option_type=option,
        proposed_action={"po_id": po_id, "change": change},
    )
    return make_approval(tenant, rec, make_user(tenant), decision=decision).pk


@pytest.fixture
def client(tenant_a):
    return api_key_client(tenant_a)


def hdr(tenant, key=None):
    h = {"HTTP_X_TENANT_ID": tenant.id}
    if key:
        h["HTTP_IDEMPOTENCY_KEY"] = key
    return h


def patch(client, tenant, po_id, body, key="K-1"):
    return client.patch(f"{URL}/purchase-orders/{po_id}", body, format="json", **hdr(tenant, key))


# --- auth and tenant -------------------------------------------------------------------------
def test_requires_a_system_key_and_a_matching_tenant_header(tenant_a, tenant_b, client):
    world(tenant_a)
    path = f"{URL}/purchase-orders"
    assert client.get(path, **hdr(tenant_a)).status_code == 200
    r = client.get(path)  # no X-Tenant-ID: never "all tenants"
    assert r.status_code == 400 and r.json()["error"]["code"] == "VALIDATION_ERROR"
    assert client.get(path, HTTP_X_TENANT_ID="bad id").status_code == 400
    r = client.get(path, **hdr(tenant_b))  # the key belongs to tenant A
    assert r.status_code == 403
    from rest_framework.test import APIClient

    assert APIClient().get(path, **hdr(tenant_a)).status_code == 401
    user = jwt_client(make_user(tenant_a, role="ADMIN"))
    assert user.get(path, **hdr(tenant_a)).status_code == 403
    assert (
        user.patch(f"{path}/PO-910000", {}, format="json", **hdr(tenant_a, "k")).status_code == 403
    )


def test_every_route_needs_the_tenant_header(tenant_a, client):
    world(tenant_a)
    for path in (
        "suppliers/SUP-910001",
        "purchase-orders",
        "purchase-orders/PO-910000",
        "inventory",
        "alternate-suppliers",
        "shipments",
    ):
        assert client.get(f"{URL}/{path}").status_code == 400, path
        assert client.get(f"{URL}/{path}", **hdr(tenant_a)).status_code == 200, path
    r = client.patch(
        f"{URL}/purchase-orders/PO-910000", {}, format="json", HTTP_IDEMPOTENCY_KEY="k"
    )
    assert r.status_code == 400


def test_other_tenants_rows_are_404(tenant_a, tenant_b, client):
    world(tenant_a)
    world(tenant_b, 920000)
    assert client.get(f"{URL}/purchase-orders/PO-920000", **hdr(tenant_a)).status_code == 404
    assert client.get(f"{URL}/suppliers/SUP-920001", **hdr(tenant_a)).status_code == 404
    body = client.get(f"{URL}/purchase-orders", **hdr(tenant_a)).json()
    assert [p["po_id"] for p in body["results"]] == ["PO-910000"] and body["count"] == 1
    foreign = approve(tenant_b, "PO-920000", {"expected_date": NEW_DATE})
    r = patch(client, tenant_a, "PO-920000", {"expected_date": NEW_DATE, "approval_id": foreign})
    assert r.status_code == 404
    assert PurchaseOrder.objects.get(tenant=tenant_b, erp_id="PO-920000").last_change is None


def test_role_matrix_entries():
    from apps.accounts.permissions import ROLE_MATRIX, SYSTEM

    assert ROLE_MATRIX["erp.read"].methods == {"GET": frozenset({SYSTEM})}
    assert ROLE_MATRIX["erp.write"].methods == {
        "PATCH": frozenset({SYSTEM}),
        "POST": frozenset({SYSTEM}),
    }


# --- approval gate ---------------------------------------------------------------------------
def unchanged(tenant):
    po = PurchaseOrder.objects.get(tenant=tenant, erp_id="PO-910000")
    return po.last_change is None and po.expected_date == date(2026, 12, 1)


def test_change_needs_an_approved_recommendation_for_that_po(tenant_a, tenant_b, client):
    world(tenant_a)
    world(tenant_b, 920000)
    change = {"expected_date": NEW_DATE}
    r = patch(client, tenant_a, "PO-910000", change)
    assert r.status_code == 422 and r.json()["error"]["details"]["reason"] == "APPROVAL_REQUIRED"
    bad = {
        "unknown id": "APR-999999",
        "other tenant": approve(tenant_b, "PO-910000", change),
        "other po": approve(tenant_a, "PO-OTHER", change),
        "rejected": approve(tenant_a, "PO-910000", change, decision="REJECT"),
        "pending rec": approve(tenant_a, "PO-910000", change, status=Recommendation.Status.PENDING),
    }
    for name, approval_id in bad.items():
        r = patch(client, tenant_a, "PO-910000", {**change, "approval_id": approval_id}, key=name)
        assert r.status_code == 422, name
        assert r.json()["error"]["details"]["reason"] == "APPROVAL_NOT_VALID", name
    assert unchanged(tenant_a)
    good = approve(tenant_a, "PO-910000", change)
    r = patch(
        client,
        tenant_a,
        "PO-910000",
        {"expected_date": "2027-02-01", "approval_id": good},
        key="other-date",
    )
    assert r.status_code == 422 and r.json()["error"]["details"]["reason"] == "CHANGE_NOT_APPROVED"
    assert unchanged(tenant_a)
    r = patch(client, tenant_a, "PO-910000", {**change, "approval_id": good}, key="ok")
    assert r.status_code == 200 and r.json()["change_type"] == "RESCHEDULE"


# --- writes: rules, idempotency, audit -------------------------------------------------------
def test_reschedule_split_and_reassign(tenant_a, client):
    po, _sup, alt, bad = world(tenant_a)
    chg = {"supplier_id": alt.erp_id, "qty": 40}
    aid = approve(tenant_a, "PO-910000", chg)
    r = patch(client, tenant_a, "PO-910000", {**chg, "approval_id": aid, "reason": "why"})
    body = r.json()
    assert r.status_code == 200 and body["change_type"] == "SPLIT"
    assert body["po"]["lines"][0]["qty"] == 60 and body["po"]["amount"]["amount"] == "600.00"
    new = body["created_po"]
    assert new["split_from_po_id"] == "PO-910000" and new["supplier_id"] == alt.erp_id
    assert (
        new["amount"]["amount"] == "480.00" and new["lines"][0]["unit_price"]["amount"] == "12.00"
    )
    assert PurchaseOrder.objects.filter(tenant=tenant_a, erp_id=new["po_id"]).exists()
    # whole-PO reassign to the unqualified alternate is refused; to the qualified one is fine
    chg2 = {"supplier_id": bad.erp_id}
    r = patch(
        client,
        tenant_a,
        "PO-910000",
        {**chg2, "approval_id": approve(tenant_a, "PO-910000", chg2)},
        key="K-2",
    )
    assert r.status_code == 422 and "not qualified" in r.json()["error"]["message"]
    chg3 = {"supplier_id": alt.erp_id, "expected_date": NEW_DATE}
    r = patch(
        client,
        tenant_a,
        "PO-910000",
        {**chg3, "approval_id": approve(tenant_a, "PO-910000", chg3)},
        key="K-3",
    )
    assert r.json()["change_type"] == "REASSIGN" and r.json()["po"]["expected_date"] == NEW_DATE


def test_validation_errors(tenant_a, client):
    world(tenant_a)
    for body in ({"qty": 0}, {"supplier_id": "bad"}, {"expected_date": "x"}, {"nope": 1}, []):
        r = patch(client, tenant_a, "PO-910000", body)
        assert r.status_code == 400 and r.json()["error"]["code"] == "VALIDATION_ERROR", body
    r = client.patch(
        f"{URL}/purchase-orders/PO-910000",
        {"expected_date": NEW_DATE},
        format="json",
        **hdr(tenant_a),
    )
    assert r.status_code == 400  # Idempotency-Key is required
    assert unchanged(tenant_a)


def test_idempotency_replay_and_key_reuse(tenant_a, client):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    first = patch(client, tenant_a, "PO-910000", body, key="EXE-1")
    assert first.status_code == 200 and "Idempotent-Replayed" not in first
    again = patch(client, tenant_a, "PO-910000", body, key="EXE-1")
    assert again.status_code == 200 and again["Idempotent-Replayed"] == "true"
    assert again.json() == first.json()
    assert AuditEvent.objects.filter(action="erp.purchase_order.changed").count() == 1
    assert ErpIdempotencyKey.objects.filter(tenant=tenant_a, key="EXE-1").count() == 1
    other = {**body, "expected_date": "2027-03-01"}
    r = patch(client, tenant_a, "PO-910000", other, key="EXE-1")
    assert r.status_code == 409
    err = r.json()["error"]
    assert err["code"] == "CONFLICT" and err["details"] == {
        "reason": "KEY_REUSED",
        "idempotency_key": "EXE-1",
    }
    assert PurchaseOrder.objects.get(tenant=tenant_a, erp_id="PO-910000").expected_date == date(
        2027, 1, 15
    )


def test_a_refusal_is_replayed_and_audited_and_writes_nothing(tenant_a, client):
    world(tenant_a)
    chg = {"expected_date": "2000-01-01"}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    r1 = patch(client, tenant_a, "PO-910000", body, key="K-X")
    r2 = patch(client, tenant_a, "PO-910000", body, key="K-X")
    assert r1.status_code == r2.status_code == 422 and r2["Idempotent-Replayed"] == "true"
    assert unchanged(tenant_a)
    assert AuditEvent.objects.filter(action="erp.purchase_order.change_refused").count() == 1


def test_crash_in_the_middle_rolls_everything_back(tenant_a, client, monkeypatch):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    monkeypatch.setattr(erp_store, "_recalc", lambda *a: (_ for _ in ()).throw(RuntimeError("x")))
    client.raise_request_exception = False
    r = patch(client, tenant_a, "PO-910000", body, key="K-C")
    assert r.status_code == 500
    assert unchanged(tenant_a)
    from apps.core.models import PurchaseOrderLine

    assert PurchaseOrderLine.objects.get(po__erp_id="PO-910000").due_date == date(2026, 12, 1)
    assert not ErpIdempotencyKey.objects.filter(key="K-C").exists()


def test_audit_row_names_the_approval(tenant_a, client):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    aid = approve(tenant_a, "PO-910000", chg)
    patch(client, tenant_a, "PO-910000", {**chg, "approval_id": aid})
    row = AuditEvent.objects.get(action="erp.purchase_order.changed")
    assert row.tenant_id == tenant_a.id and row.entity_id == "PO-910000"
    assert row.data["approval_id"] == aid and row.actor == "SYSTEM"


# --- adapter provider, erp-status, target_system ----------------------------------------------
def test_adapter_defaults_to_the_django_provider(tenant_a, settings):
    settings.ERP_PROVIDER = "django"
    settings.ERP_DISPLAY_NAME = ""
    world(tenant_a)
    client = erp.make_http_client("http://127.0.0.1:1", "", 1.0)  # nothing listens there
    assert isinstance(client, erp.DjangoErpClient)
    snap = erp.fetch_snapshot(client, "SUP-910001", tenant_a.id, None)
    assert [p["po_id"] for p in snap["purchase_orders"]] == ["PO-910000"]
    assert [a["supplier_id"] for a in snap["alternate_suppliers"]] == ["SUP-910002", "SUP-910003"]
    health = erp.erp_health()
    assert health["status"] == "connected" and health["erp_type"] == "django"
    assert "Mock" not in health["display_name"]
    settings.ERP_DISPLAY_NAME = "Acme ERP"
    assert erp.erp_health()["display_name"] == "Acme ERP"


def test_http_provider_keeps_the_http_client(settings):
    import httpx

    settings.ERP_PROVIDER = "http"
    settings.ERP_DISPLAY_NAME = ""
    client = erp.make_http_client("http://127.0.0.1:1", "k", 1.0)
    assert isinstance(client, httpx.Client)
    client.close()
    assert erp.target_system() == "external-erp"
    health = erp.erp_health()  # nothing answers at 127.0.0.1:... -> down, never an exception
    assert health["erp_type"] == "http" and health["display_name"] == "External ERP"


def test_erp_status_route_reports_the_provider(tenant_a, settings):
    settings.ERP_PROVIDER = "django"
    settings.ERP_DISPLAY_NAME = ""
    admin = jwt_client(make_user(tenant_a, role="ADMIN"))
    body = admin.get("/api/v1/integrations/erp-status").json()
    assert body["status"] == "connected" and body["erp_type"] == "django"
    assert body["display_name"] == "SupplyGuard ERP (built-in)"


@pytest.mark.usefixtures("fake_triggers")
def test_execution_target_system_follows_the_provider(tenant_a, settings):
    settings.ERP_PROVIDER = "django"
    settings.ERP_TARGET_SYSTEM = ""
    exe = _approved_execution(
        tenant_a, "REVISED_SCHEDULE", {"expected_date": NEW_DATE}, via_api=True
    )
    assert exe.target_system == "supplyguard-erp"


# --- opt-in execution trigger ------------------------------------------------------------------
TRIGGER = "apps.integrations.erp_execution.DjangoErpExecutionTrigger"


def _approved_execution(tenant, option, change, po_id="PO-910000", via_api=False):
    case = case_in(tenant, S.PENDING_APPROVAL if via_api else S.APPROVED)
    rec = make_rec(
        tenant,
        case,
        option_type=option,
        status=Recommendation.Status.PENDING if via_api else Recommendation.Status.APPROVED,
        proposed_action={"po_id": po_id, "change": change},
    )
    if via_api:
        pm = make_user(tenant, role="PROCUREMENT_MANAGER")
        r = jwt_client(pm).post(
            f"/api/v1/recommendations/{rec.pk}/decision", {"decision": "APPROVE"}, format="json"
        )
        assert r.status_code == 201, r.content
        return Execution.objects.get(approval__recommendation=rec)
    approval = make_approval(tenant, rec, make_user(tenant))
    return Execution.objects.create(
        tenant=tenant, approval=approval, request_payload=rec.proposed_action
    )


def run(exe, cbs):
    with cbs(execute=True):
        services.start_execution(exe.pk, exe.tenant_id, exe.approval.risk_case.correlation_id)
    exe.refresh_from_db()
    return exe


@pytest.fixture
def trigger_on(settings):
    settings.WORKFLOW_EXECUTION_TRIGGER = TRIGGER


def test_trigger_applies_verifies_and_recovers(
    tenant_a, trigger_on, django_capture_on_commit_callbacks
):
    world(tenant_a)
    exe = _approved_execution(tenant_a, "REVISED_SCHEDULE", {"expected_date": NEW_DATE})
    exe = run(exe, django_capture_on_commit_callbacks)
    case = exe.approval.risk_case
    case.refresh_from_db()
    assert exe.status == "SUCCEEDED" and case.status == S.RECOVERED
    assert exe.response_payload["verified"] is True and exe.response_status == 200
    po = PurchaseOrder.objects.get(tenant=tenant_a, erp_id="PO-910000")
    assert po.expected_date == date(2027, 1, 15)
    assert po.last_change["approval_id"] == exe.approval_id
    assert ErpIdempotencyKey.objects.filter(key=exe.pk).count() == 1


def test_trigger_split_and_reassign(tenant_a, trigger_on, django_capture_on_commit_callbacks):
    _po, _sup, alt, _bad = world(tenant_a)
    exe = run(
        _approved_execution(tenant_a, "SPLIT_ORDER", {"supplier_id": alt.erp_id, "qty": 30}),
        django_capture_on_commit_callbacks,
    )
    assert exe.status == "SUCCEEDED" and exe.response_payload["change_type"] == "SPLIT"
    new = PurchaseOrder.objects.get(tenant=tenant_a, split_from_po_id="PO-910000")
    assert new.lines.get().qty == 30


def test_trigger_inventory_transfer_fails_clearly(
    tenant_a, trigger_on, django_capture_on_commit_callbacks
):
    world(tenant_a)
    exe = _approved_execution(
        tenant_a, "INVENTORY_TRANSFER", {"from": "DC-1", "to": "DC-2", "qty": 5}
    )
    exe = run(exe, django_capture_on_commit_callbacks)
    case = exe.approval.risk_case
    case.refresh_from_db()
    assert exe.status == "FAILED" and exe.error_class == "BUSINESS" and not exe.retryable
    assert "INVENTORY_TRANSFER" in exe.error and case.status == S.EXECUTION_FAILED
    assert not ErpIdempotencyKey.objects.exists()


def test_trigger_refusal_is_a_failure_not_a_success(
    tenant_a, trigger_on, django_capture_on_commit_callbacks
):
    po, *_ = world(tenant_a)
    PurchaseOrder.objects.filter(pk=po.pk).update(status="RECEIVED")
    exe = _approved_execution(tenant_a, "REVISED_SCHEDULE", {"expected_date": NEW_DATE})
    exe = run(exe, django_capture_on_commit_callbacks)
    assert exe.status == "FAILED" and exe.error_class == "BUSINESS"
    assert "only OPEN POs can change" in exe.error and exe.response_status == 422
    assert PurchaseOrder.objects.get(pk=po.pk).last_change is None


def test_trigger_unknown_po_and_empty_change_fail(
    tenant_a, trigger_on, django_capture_on_commit_callbacks
):
    world(tenant_a)
    exe = run(
        _approved_execution(tenant_a, "REVISED_SCHEDULE", {"expected_date": NEW_DATE}, "PO-404"),
        django_capture_on_commit_callbacks,
    )
    assert exe.status == "FAILED" and "not found" in exe.error
    exe2 = run(
        _approved_execution(tenant_a, "REVISED_SCHEDULE", {}), django_capture_on_commit_callbacks
    )
    assert exe2.status == "FAILED" and exe2.error_class == "VALIDATION"


def test_default_trigger_is_unchanged():
    from django.conf import settings

    assert settings.WORKFLOW_EXECUTION_TRIGGER == "apps.workflow.hooks.StubExecutionTrigger"


# --- B1 (S-04 review): the change must BE the approved change, and an approval is used once ----
def _unchanged_split_world(tenant):
    po = PurchaseOrder.objects.get(tenant=tenant, erp_id="PO-910000")
    return (
        po.supplier.erp_id == "SUP-910001"
        and po.last_change is None
        and not PurchaseOrder.objects.filter(tenant=tenant, split_from_po_id__gt="").exists()
    )


def _refused(r, reason, field=None):
    assert r.status_code == 422, r.content
    details = r.json()["error"]["details"]
    assert details["reason"] == reason
    if field:
        assert details["field"] == field


@pytest.mark.parametrize(
    ("approved", "sent", "field"),
    [
        ({"supplier_id": "SUP-910002", "qty": 40}, {"supplier_id": "SUP-910002"}, "qty"),
        (
            {"supplier_id": "SUP-910002", "expected_date": NEW_DATE},
            {"supplier_id": "SUP-910002"},
            "expected_date",
        ),
        (
            {"supplier_id": "SUP-910002", "qty": 40, "item_id": "ITM-1"},
            {"supplier_id": "SUP-910002", "qty": 40},
            "item_id",
        ),
        (
            {"expected_date": NEW_DATE},
            {"expected_date": NEW_DATE, "supplier_id": "SUP-910002"},
            "supplier_id",
        ),  # an extra field that was not approved
        ({"supplier_id": "SUP-910002", "qty": 40}, {"qty": 40}, "supplier_id"),
    ],
)
def test_every_approved_field_must_be_sent_and_nothing_extra(
    tenant_a, client, approved, sent, field
):
    world(tenant_a)
    aid = approve(tenant_a, "PO-910000", approved)
    r = patch(client, tenant_a, "PO-910000", {**sent, "approval_id": aid})
    if "qty" in sent and "supplier_id" not in sent:
        assert r.status_code == 422  # refused either way (qty needs a supplier); PO unchanged
    else:
        _refused(r, "CHANGE_NOT_APPROVED", field)
    assert _unchanged_split_world(tenant_a)
    assert unchanged(tenant_a)


def test_none_and_missing_are_the_same_for_an_approved_field(tenant_a, client):
    world(tenant_a)
    chg = {"expected_date": NEW_DATE}
    aid = approve(tenant_a, "PO-910000", {**chg, "qty": None, "item_id": None})
    r = patch(client, tenant_a, "PO-910000", {**chg, "qty": None, "approval_id": aid})
    assert r.status_code == 200


def test_an_approval_is_used_once(tenant_a, client):
    world(tenant_a)
    chg = {"supplier_id": "SUP-910002", "qty": 40}
    body = {**chg, "approval_id": approve(tenant_a, "PO-910000", chg)}
    first = patch(client, tenant_a, "PO-910000", body, key="K-1")
    assert first.status_code == 200 and first.json()["change_type"] == "SPLIT"
    # same key + same request still replays the stored answer
    again = patch(client, tenant_a, "PO-910000", body, key="K-1")
    assert again.status_code == 200 and again["Idempotent-Replayed"] == "true"
    assert again.json() == first.json()
    # another key with the same approval is refused, audited, and moves nothing
    second = patch(client, tenant_a, "PO-910000", body, key="K-2")
    _refused(second, "APPROVAL_ALREADY_USED")
    via_post = client.post(
        f"{URL}/purchase-orders/PO-910000", body, format="json", **hdr(tenant_a, "K-3")
    )
    _refused(via_post, "APPROVAL_ALREADY_USED")
    assert PurchaseOrder.objects.get(erp_id="PO-910000").lines.get().qty == 60  # moved once
    assert PurchaseOrder.objects.filter(tenant=tenant_a, split_from_po_id="PO-910000").count() == 1
    refusals = AuditEvent.objects.filter(action="erp.purchase_order.change_refused")
    assert refusals.filter(data__reason="APPROVAL_ALREADY_USED").count() == 2
    assert AuditEvent.objects.filter(action="erp.purchase_order.changed").count() == 1


def test_a_refused_first_attempt_does_not_use_up_the_approval(tenant_a, client):
    world(tenant_a)
    chg = {"supplier_id": "SUP-910003", "qty": 40}  # SUP-910003 is not qualified
    aid = approve(tenant_a, "PO-910000", chg)
    r = patch(client, tenant_a, "PO-910000", {**chg, "approval_id": aid}, key="K-1")
    assert r.status_code == 422 and "not qualified" in r.json()["error"]["message"]
    wrong = patch(
        client, tenant_a, "PO-910000", {"supplier_id": "SUP-910003", "approval_id": aid}, key="K-2"
    )
    _refused(wrong, "CHANGE_NOT_APPROVED", "qty")
    PurchaseOrder.objects.filter(erp_id="PO-910000").update(status="RECEIVED")
    closed = patch(client, tenant_a, "PO-910000", {**chg, "approval_id": aid}, key="K-3")
    assert closed.status_code == 422
    PurchaseOrder.objects.filter(erp_id="PO-910000").update(status="OPEN")
    AlternateSupplier.objects.filter(supplier_erp_id="SUP-910003").update(qualified=True)
    ok = patch(client, tenant_a, "PO-910000", {**chg, "approval_id": aid}, key="K-4")
    assert ok.status_code == 200 and ok.json()["change_type"] == "SPLIT"


@pytest.mark.parametrize(
    ("option", "change"),
    [
        ("ALTERNATE_SUPPLIER", {"supplier_id": "SUP-910002"}),
        ("SPLIT_ORDER", {"supplier_id": "SUP-910002", "qty": 30, "item_id": "ITM-1"}),
        ("REVISED_SCHEDULE", {"expected_date": NEW_DATE}),
    ],
)
def test_the_approve_to_execute_path_still_succeeds(
    tenant_a, trigger_on, django_capture_on_commit_callbacks, option, change
):
    world(tenant_a)
    exe = run(_approved_execution(tenant_a, option, change), django_capture_on_commit_callbacks)
    assert exe.status == "SUCCEEDED", exe.error
    assert exe.approval.risk_case.status == S.RECOVERED
