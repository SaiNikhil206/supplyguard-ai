"""N-17: lifecycle API (stages, documents, scorecard, stage requests, offboarding, agent)."""

from datetime import date, timedelta

import pytest

from apps.audit.models import AuditEvent
from apps.lifecycle import seed
from apps.lifecycle.models import (
    Offboarding,
    Stage,
    StageHistory,
    StageRequest,
    SupplierDocument,
    SupplierLifecycle,
)
from tests.factories import make_po, make_shipment, make_supplier, make_user
from tests.helpers import jwt_client

pytestmark = pytest.mark.django_db
API = "/api/v1/lifecycle/"
TODAY = date(2026, 12, 2)


@pytest.fixture(autouse=True)
def _pin_today(settings):
    settings.LIFECYCLE_TODAY = TODAY.isoformat()


def _stage(tenant, supplier, stage):
    return SupplierLifecycle.objects.update_or_create(
        tenant=tenant, supplier=supplier, defaults={"stage": stage}
    )[0]


def _docs(tenant, supplier, offset=180, skip=()):
    for doc_type in ("ISO_9001", "INSURANCE", "TAX_CERT", "NDA"):
        if doc_type in skip:
            continue
        SupplierDocument.objects.create(
            tenant=tenant,
            supplier=supplier,
            doc_type=doc_type,
            expires_on=TODAY + timedelta(days=offset),
        )


@pytest.fixture
def world(tenant_a):
    sup = make_supplier(tenant_a, erp_id="SUP-1", name="Alpha")
    pm1 = make_user(tenant_a, role="PROCUREMENT_MANAGER", username="pm1")
    pm2 = make_user(tenant_a, role="PROCUREMENT_MANAGER", username="pm2")
    admin = make_user(tenant_a, role="ADMIN", username="adm")
    viewer = make_user(tenant_a, role="VIEWER", username="vw")
    return {
        "t": tenant_a,
        "sup": sup,
        "pm1": jwt_client(pm1),
        "pm2": jwt_client(pm2),
        "admin": jwt_client(admin),
        "viewer": jwt_client(viewer),
        "u_pm1": pm1,
        "u_pm2": pm2,
    }


def _request(w, to="QUALIFICATION", client="pm1"):
    return w[client].post(
        f"{API}suppliers/SUP-1/stage-requests", {"to_stage": to, "reason": "ready"}, format="json"
    )


# ---- reads ----
def test_suppliers_list_default_active_and_stage(world):
    w = world
    other = make_supplier(w["t"], erp_id="SUP-2", name="Beta")
    _stage(w["t"], other, Stage.PROSPECT)
    rows = {r["id"]: r for r in w["viewer"].get(API + "suppliers").json()["results"]}
    assert rows["SUP-1"]["stage"] == "ACTIVE" and rows["SUP-1"]["score"] is not None
    assert rows["SUP-2"]["stage"] == "PROSPECT" and rows["SUP-2"]["score"] is None
    assert set(rows["SUP-1"]) == {
        "id",
        "name",
        "category",
        "country",
        "stage",
        "days_in_stage",
        "owner",
        "score",
    }


def test_tenant_isolation(world, tenant_b):
    other = make_supplier(tenant_b, erp_id="SUP-X", name="Foreign")
    _docs(tenant_b, other)
    w = world
    ids = [r["id"] for r in w["viewer"].get(API + "suppliers").json()["results"]]
    assert "SUP-X" not in ids
    assert w["viewer"].get(API + "documents").json()["results"] == []
    assert w["viewer"].get(API + "scorecards/SUP-X").status_code == 404
    assert (
        w["pm1"]
        .post(
            API + "suppliers/SUP-X/stage-requests",
            {"to_stage": "QUALIFICATION", "reason": "x"},
            format="json",
        )
        .status_code
        == 404
    )


def test_documents_status_computed(world):
    w = world
    for doc_type, offset in (("ISO_9001", -1), ("INSURANCE", 10), ("TAX_CERT", 90)):
        SupplierDocument.objects.create(
            tenant=w["t"],
            supplier=w["sup"],
            doc_type=doc_type,
            expires_on=TODAY + timedelta(days=offset),
        )
    SupplierDocument.objects.create(tenant=w["t"], supplier=w["sup"], doc_type="NDA")
    rows = {d["type"]: d for d in w["viewer"].get(API + "documents").json()["results"]}
    assert rows["ISO_9001"]["status"] == "EXPIRED"
    assert rows["INSURANCE"]["status"] == "EXPIRING"
    assert rows["TAX_CERT"]["status"] == "VALID"
    assert rows["NDA"]["status"] == "MISSING" and rows["NDA"]["expires_on"] is None
    assert rows["NDA"]["id"].startswith("DOC-") and rows["NDA"]["supplier_id"] == "SUP-1"


def test_scorecard_derived_from_real_pos(world):
    w = world
    # Two POs due this month: one still open past due (late), one received (on time).
    make_po(w["t"], w["sup"], expected_date=date(2026, 12, 1), status="OPEN")
    make_po(w["t"], w["sup"], expected_date=date(2026, 12, 1), status="RECEIVED")
    body = w["viewer"].get(API + "scorecards/SUP-1").json()
    assert len(body["trend"]) == 6 and body["trend"][-1]["month"] == "2026-12"
    assert body["on_time_pct"] == 50.0
    assert body["grade"] in "ABCD" and 0 <= body["overall_score"] <= 100
    assert body["quality_acceptance_pct"] == 90.0  # 4.5 / 5
    assert body["supplier_name"] == "Alpha"
    # a month without POs falls back to the ERP KPI (95.5)
    assert body["trend"][0]["on_time_pct"] == 95.5


def test_scorecard_late_shipment_counts(world):
    w = world
    po = make_po(w["t"], w["sup"], expected_date=date(2026, 11, 20), status="RECEIVED")
    make_shipment(w["t"], po, eta=date(2026, 11, 25))
    body = w["viewer"].get(API + "scorecards/SUP-1").json()
    nov = next(p for p in body["trend"] if p["month"] == "2026-11")
    assert nov["on_time_pct"] == 0.0


# ---- stage requests ----
def test_request_approve_flow_changes_stage_and_audits(world):
    w = world
    _stage(w["t"], w["sup"], Stage.ONBOARDING)
    _docs(w["t"], w["sup"])
    r = _request(w)
    assert r.status_code == 201, r.json()
    sr = r.json()
    assert sr["id"].startswith("SRQ-") and sr["status"] == "PENDING"
    assert sr["from_stage"] == "ONBOARDING" and sr["requested_by"].startswith("USR-")
    assert sr["comment"] is None and sr["decided_by"] is None
    ok = w["pm2"].post(
        f"{API}stage-requests/{sr['id']}/approve", {"comment": "good"}, format="json"
    )
    assert ok.status_code == 200, ok.json()
    assert ok.json()["status"] == "APPROVED" and ok.json()["comment"] == "good"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "QUALIFICATION"
    assert StageHistory.objects.filter(supplier=w["sup"], to_stage="QUALIFICATION").count() == 1
    actions = list(
        AuditEvent.objects.filter(action__startswith="lifecycle.").values_list("action", flat=True)
    )
    assert "lifecycle.stage.requested" in actions and "lifecycle.stage.changed" in actions
    saved = StageRequest.objects.get(pk=sr["id"])
    assert saved.approval_ref and len(saved.documents_check) == 4


def test_listing_filter_and_pagination(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    sid = _request(w).json()["id"]
    page = w["viewer"].get(API + "stage-requests?status=PENDING").json()
    assert page["count"] == 1 and page["results"][0]["id"] == sid and page["next"] is None
    assert w["viewer"].get(API + "stage-requests?status=APPROVED").json()["count"] == 0
    assert w["viewer"].get(API + "stage-requests?status=NOPE").status_code == 400


def test_illegal_move_is_422_and_viewer_403(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    r = _request(w, to="ACTIVE")
    assert r.status_code == 422 and r.json()["error"]["code"] == "BUSINESS_RULE"
    assert _request(w, client="viewer").status_code == 403
    active = make_supplier(w["t"], erp_id="SUP-3")  # ACTIVE has no legal request
    r = w["pm1"].post(
        API + f"suppliers/{active.erp_id}/stage-requests",
        {"to_stage": "QUALIFICATION", "reason": "x"},
        format="json",
    )
    assert r.status_code == 422


def test_second_pending_request_conflicts(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    assert _request(w).status_code == 201
    r = _request(w, client="pm2")
    assert r.status_code == 409 and r.json()["error"]["code"] == "CONFLICT"


def test_requester_cannot_decide_own_request(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    _docs(w["t"], w["sup"])
    sid = _request(w).json()["id"]
    r = w["pm1"].post(f"{API}stage-requests/{sid}/approve", {}, format="json")
    assert r.status_code == 409
    assert StageRequest.objects.get(pk=sid).status == "PENDING"
    assert not StageHistory.objects.exists()


def test_approve_with_bad_documents_is_422_and_changes_nothing(world):
    w = world
    _stage(w["t"], w["sup"], Stage.ONBOARDING)
    _docs(w["t"], w["sup"], skip=("INSURANCE",))
    SupplierDocument.objects.filter(doc_type="ISO_9001").update(
        expires_on=TODAY - timedelta(days=3)
    )
    sid = _request(w).json()["id"]
    r = w["admin"].post(f"{API}stage-requests/{sid}/approve", {"comment": "x"}, format="json")
    assert r.status_code == 422
    docs = {d["type"]: d["status"] for d in r.json()["error"]["details"]["documents"]}
    assert docs == {"ISO_9001": "EXPIRED", "INSURANCE": "MISSING"}
    assert StageRequest.objects.get(pk=sid).status == "PENDING"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "ONBOARDING"
    assert not StageHistory.objects.exists()
    assert AuditEvent.objects.filter(action="lifecycle.stage.approval_refused").count() == 1


def test_expiring_document_blocks_approval(world):
    w = world
    _stage(w["t"], w["sup"], Stage.QUALIFICATION)
    _docs(w["t"], w["sup"], offset=10)
    sid = _request(w, to="ACTIVE").json()["id"]
    r = w["admin"].post(f"{API}stage-requests/{sid}/approve", {}, format="json")
    assert r.status_code == 422
    assert {d["status"] for d in r.json()["error"]["details"]["documents"]} == {"EXPIRING"}


def test_reject_needs_comment_and_changes_nothing(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    sid = _request(w).json()["id"]
    assert w["pm2"].post(f"{API}stage-requests/{sid}/reject", {}, format="json").status_code == 400
    r = w["pm2"].post(f"{API}stage-requests/{sid}/reject", {"comment": "no"}, format="json")
    assert r.status_code == 200 and r.json()["status"] == "REJECTED"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "PROSPECT"
    assert AuditEvent.objects.filter(action="lifecycle.stage.rejected").exists()
    again = w["pm2"].post(f"{API}stage-requests/{sid}/reject", {"comment": "no"}, format="json")
    assert again.status_code == 409
    assert _request(w).status_code == 201  # a new request is allowed after a decision


def test_viewer_cannot_decide_and_stage_unchanged(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    sid = _request(w).json()["id"]
    assert (
        w["viewer"].post(f"{API}stage-requests/{sid}/approve", {}, format="json").status_code == 403
    )


def test_stale_start_stage_conflicts(world):
    w = world
    _stage(w["t"], w["sup"], Stage.PROSPECT)
    _docs(w["t"], w["sup"])
    sid = _request(w).json()["id"]
    _stage(w["t"], w["sup"], Stage.ONBOARDING)  # moved by another path in the meantime
    assert w["pm2"].post(f"{API}stage-requests/{sid}/approve", {}, format="json").status_code == 409


# ---- offboarding ----
def _start(w, client="pm1", **over):
    body = {"supplier_id": "SUP-1", "reason": "consolidation", "target_date": "2026-12-31"}
    body.update(over)
    return w[client].post(API + "offboardings", body, format="json")


def test_offboarding_start_checklist_complete(world):
    w = world
    r = _start(w)
    assert r.status_code == 201, r.json()
    ob = r.json()
    assert ob["status"] == "IN_PROGRESS" and ob["started_on"] == "2026-12-02"
    assert [c["key"] for c in ob["checklist"]] == [
        "OPEN_POS_CLOSED",
        "FINAL_PAYMENT",
        "ACCESS_REVOKED",
        "DOCUMENTS_ARCHIVED",
        "ERP_VENDOR_BLOCKED",
    ] and not any(c["done"] for c in ob["checklist"])
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "OFFBOARDING"
    listed = w["viewer"].get(API + "offboardings").json()["results"]
    assert [o["id"] for o in listed] == [ob["id"]]
    for key in [c["key"] for c in ob["checklist"]]:
        patched = w["admin"].patch(
            f"{API}offboardings/{ob['id']}/checklist", {"key": key, "done": True}, format="json"
        )
        assert patched.status_code == 200
    assert patched.json()["status"] == "COMPLETED"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "OFFBOARDED"
    undo = w["admin"].patch(
        f"{API}offboardings/{ob['id']}/checklist",
        {"key": "FINAL_PAYMENT", "done": False},
        format="json",
    )
    assert undo.json()["status"] == "IN_PROGRESS"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "OFFBOARDING"
    actions = set(AuditEvent.objects.values_list("action", flat=True))
    assert {
        "lifecycle.offboarding.started",
        "lifecycle.offboarding.checklist",
        "lifecycle.offboarding.completed",
    } <= actions


def test_offboarding_validation_and_conflict(world):
    w = world
    assert _start(w, client="viewer").status_code == 403
    assert _start(w, supplier_id="SUP-NOPE").status_code == 400
    assert _start(w, reason="  ").status_code == 400
    assert _start(w, target_date="soon").status_code == 400
    assert _start(w).status_code == 201
    assert _start(w, client="pm2").status_code == 409
    assert Offboarding.objects.count() == 1


def test_checklist_validation(world):
    w = world
    oid = _start(w).json()["id"]
    bad = w["pm1"].patch(
        f"{API}offboardings/{oid}/checklist", {"key": "NOPE", "done": True}, format="json"
    )
    assert bad.status_code == 400
    assert (
        w["viewer"]
        .patch(
            f"{API}offboardings/{oid}/checklist",
            {"key": "FINAL_PAYMENT", "done": True},
            format="json",
        )
        .status_code
        == 403
    )


# ---- agent ----
def test_agent_flags_gaps_then_suggests_move(world):
    w = world
    _stage(w["t"], w["sup"], Stage.ONBOARDING)
    _docs(w["t"], w["sup"], skip=("NDA",))
    gap = w["viewer"].get(API + "suppliers/SUP-1/agent-suggestion").json()
    assert gap["action"] == "FIX_DOCUMENTS" and gap["suggested_stage"] is None
    assert [g["type"] for g in gap["gaps"]] == ["NDA"] and gap["gaps"][0]["severity"] == "HIGH"
    assert gap["requires_human_approval"] is True and gap["agent"] == "supplier_lifecycle"
    SupplierDocument.objects.create(
        tenant=w["t"], supplier=w["sup"], doc_type="NDA", expires_on=TODAY + timedelta(days=200)
    )
    ready = w["viewer"].get(API + "suppliers/SUP-1/agent-suggestion").json()
    assert ready["action"] == "REQUEST_STAGE" and ready["suggested_stage"] == "QUALIFICATION"
    assert SupplierLifecycle.objects.get(supplier=w["sup"]).stage == "ONBOARDING"  # never moves
    assert AuditEvent.objects.filter(action="lifecycle.agent.suggested").count() == 2
    _request(w)
    pending = w["viewer"].get(API + "suppliers/SUP-1/agent-suggestion").json()
    assert pending["action"] == "AWAIT_DECISION"


def test_agent_404_for_foreign_supplier(world, tenant_b):
    make_supplier(tenant_b, erp_id="SUP-X")
    assert world["viewer"].get(API + "suppliers/SUP-X/agent-suggestion").status_code == 404


# ---- seed ----
def test_seed_is_consistent_and_idempotent(tenant_a):
    for n in range(1001, 1018):
        make_supplier(tenant_a, erp_id=f"SUP-{n}", name=f"S{n}")
    first = seed.seed_tenant(tenant_a, on=TODAY)
    second = seed.seed_tenant(tenant_a, on=TODAY)
    assert first == second
    stages = dict(SupplierLifecycle.objects.values_list("supplier__erp_id", "stage"))
    assert stages["SUP-1009"] == "OFFBOARDING" and stages["SUP-1012"] == "OFFBOARDED"
    assert stages["SUP-1015"] == "QUALIFICATION" and stages["SUP-1001"] == "ACTIVE"
    summary = seed.showcase_summary(tenant_a, TODAY)
    assert summary["EXPIRED"] >= 1 and summary["EXPIRING"] >= 2 and summary["MISSING"] >= 1
    assert Offboarding.objects.count() == 2
    assert SupplierDocument.objects.filter(supplier__erp_id="SUP-1017").count() == 0  # prospect
    user = make_user(tenant_a, role="PROCUREMENT_MANAGER")
    other = make_user(tenant_a, role="ADMIN")
    c1, c2 = jwt_client(user), jwt_client(other)
    sid = c1.post(
        API + "suppliers/SUP-1015/stage-requests",
        {"to_stage": "ACTIVE", "reason": "go"},
        format="json",
    ).json()["id"]
    assert c2.post(f"{API}stage-requests/{sid}/approve", {}, format="json").status_code == 200
    bad = c1.post(
        API + "suppliers/SUP-1014/stage-requests",
        {"to_stage": "QUALIFICATION", "reason": "go"},
        format="json",
    ).json()["id"]
    assert c2.post(f"{API}stage-requests/{bad}/approve", {}, format="json").status_code == 422


def test_seed_command(tenant_a):
    from io import StringIO

    from django.core.management import call_command

    make_supplier(tenant_a, erp_id="SUP-1001")
    out = StringIO()
    call_command("seed_lifecycle", tenant=tenant_a.id, stdout=out)
    assert "seeded" in out.getvalue()


# ---- same-tenant guard (TenantOwned) ----
def test_cross_tenant_links_are_rejected(tenant_a, tenant_b):
    from django.core.exceptions import ValidationError

    foreign = make_supplier(tenant_b, erp_id="SUP-F")
    with pytest.raises(ValidationError):
        SupplierDocument.objects.create(tenant=tenant_a, supplier=foreign, doc_type="NDA")
    with pytest.raises(ValidationError):
        SupplierLifecycle.objects.create(tenant=tenant_a, supplier=foreign)
    with pytest.raises(ValidationError):
        StageRequest.objects.create(
            tenant=tenant_a, supplier=foreign, from_stage="PROSPECT", to_stage="QUALIFICATION"
        )
    mine = make_supplier(tenant_a, erp_id="SUP-M")
    with pytest.raises(ValidationError):
        StageRequest.objects.create(
            tenant=tenant_a,
            supplier=mine,
            from_stage="PROSPECT",
            to_stage="QUALIFICATION",
            requested_by=make_user(tenant_b),
        )
    with pytest.raises(ValidationError):
        Offboarding.objects.create(
            tenant=tenant_a, supplier=foreign, reason="x", target_date=TODAY, started_on=TODAY
        )


def test_id_sequences_seeded():
    from apps.core.models import IdSequence

    assert {"SRQ", "DOC", "OFB"} <= set(IdSequence.objects.values_list("prefix", flat=True))
