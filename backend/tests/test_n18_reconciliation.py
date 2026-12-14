"""N-18: GET /executions/reconciliation and POST /executions/reconciliation/run."""
from datetime import timedelta

import httpx
import pytest
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.core.models import Execution
from apps.integrations import erp
from apps.reconciliation import services
from apps.reconciliation.models import DriftItem, ReconciliationRun
from tests.factories import make_approval, make_execution, make_rec, make_user
from tests.helpers import jwt_client

pytestmark = pytest.mark.django_db
URL = "/api/v1/executions/reconciliation"
RUN = URL + "/run"


class _Resp:
    def __init__(self, status, body):
        self.status_code, self._b = status, body

    def json(self):
        return self._b


class FakeErp:
    """Serves /erp/purchase-orders[/id] from a dict; records every call."""

    def __init__(self, pos, fail=None):
        self.pos, self.fail, self.calls, self.closed = pos, fail, [], False

    def get(self, path, params=None, headers=None, timeout=None):
        self.calls.append((path, params, headers))
        if self.fail:
            raise self.fail
        if path == "/erp/purchase-orders":
            rows = [p for p in self.pos.values() if p["supplier_id"] == params["supplier_id"]]
            return _Resp(200, {"count": len(rows), "results": rows})
        po = self.pos.get(path.rsplit("/", 1)[1])
        return _Resp(200, po) if po else _Resp(404, {})

    def close(self):
        self.closed = True


def po(po_id, supplier="SUP-1", qty=100, due="2026-12-20", **kw):
    return {
        "po_id": po_id, "supplier_id": supplier, "status": "OPEN",
        "lines": [{"line_no": 1, "item_id": "IT-1", "qty": qty, "due_date": due}],
        "expected_date": due, **kw,
    }


@pytest.fixture
def fake(monkeypatch):
    holder = {}

    def install(pos, fail=None):
        holder["erp"] = FakeErp(pos, fail)
        monkeypatch.setattr(erp, "make_http_client", lambda *a, **k: holder["erp"])
        return holder["erp"]

    install({})
    install.holder = holder
    return install


def succeeded(tenant, po_id, change, option="REVISED_SCHEDULE"):
    rec = make_rec(tenant, option_type=option)
    exe = make_execution(
        tenant,
        approval=make_approval(tenant, rec=rec),
        status="SUCCEEDED",
        request_payload={"po_id": po_id, "change": change},
        finished_at=timezone.now(),
    )
    return exe


@pytest.fixture
def pm(tenant_a):
    return jwt_client(make_user(tenant_a, role="PROCUREMENT_MANAGER", username="pm"))


# --- compare(): the drift kinds ----------------------------------------------------------------
def _cmp(exe, pos):
    return services.compare(
        exe,
        lambda i: pos[i] if i in pos else (_ for _ in ()).throw(erp.ErpNotFound(i)),
        lambda s: [p for p in pos.values() if p["supplier_id"] == s],
    )


def test_matching_erp_is_no_drift(tenant_a):
    exe = succeeded(tenant_a, "PO-1", {"expected_date": "2026-12-20"})
    assert _cmp(exe, {"PO-1": po("PO-1", due="2026-12-20")}) is None


def test_changed_after_write(tenant_a):
    exe = succeeded(tenant_a, "PO-1", {"expected_date": "2026-12-07"})
    d = _cmp(exe, {"PO-1": po("PO-1", due="2026-12-12")})
    assert d == {
        "kind": "CHANGED_AFTER_WRITE",
        "expected": {"expected_date": "2026-12-07"},
        "actual": {"expected_date": "2026-12-12"},
    }


def test_missing_po(tenant_a):
    exe = succeeded(tenant_a, "PO-9", {"expected_date": "2026-12-07"})
    d = _cmp(exe, {})
    assert d["kind"] == "MISSING" and d["actual"] is None and d["expected"]["po_id"] == "PO-9"


def test_reassign_checks_supplier_and_ignores_unchanged_qty(tenant_a):
    exe = succeeded(tenant_a, "PO-1", {"supplier_id": "SUP-2", "qty": 100}, "ALTERNATE_SUPPLIER")
    assert _cmp(exe, {"PO-1": po("PO-1", supplier="SUP-2", qty=100)}) is None


def test_split_found_with_wrong_qty_is_partial_or_changed(tenant_a):
    exe = succeeded(
        tenant_a, "PO-1", {"supplier_id": "SUP-2", "qty": 40, "expected_date": "2026-12-20"},
        "SPLIT_ORDER",
    )
    pos = {
        "PO-1": po("PO-1", qty=60),
        "PO-2": po("PO-2", supplier="SUP-2", qty=25, split_from_po_id="PO-1", due="2026-12-20"),
    }
    d = _cmp(exe, pos)  # supplier ok, date ok, qty 25 != 40
    assert d["kind"] == "PARTIAL"
    assert d["expected"] == {"supplier_id": "SUP-2", "qty": 40, "expected_date": "2026-12-20"}
    assert d["actual"]["qty"] == 25


def test_split_po_never_created_is_missing(tenant_a):
    exe = succeeded(tenant_a, "PO-1", {"supplier_id": "SUP-2", "qty": 40}, "SPLIT_ORDER")
    d = _cmp(exe, {"PO-1": po("PO-1", qty=100)})
    assert d["kind"] == "MISSING" and d["actual"] == {"supplier_id": "SUP-1"}


def test_unverifiable_change_is_skipped(tenant_a):
    exe = succeeded(
        tenant_a, "PO-1", {"item_id": "I", "from_location_id": "A", "to_location_id": "B"},
        "INVENTORY_TRANSFER",
    )
    assert _cmp(exe, {"PO-1": po("PO-1")}) is None


# --- run + report ------------------------------------------------------------------------------
def test_empty_report_before_any_run(pm):
    r = pm.get(URL)
    assert r.status_code == 200
    body = r.json()
    assert body["count"] == 0 and body["results"] == [] and body["next"] is None
    assert body["run"]["status"] == "COMPLETED" and body["run"]["checked_count"] == 0
    assert set(body["run"]["drift_by_kind"]) == {"MISSING", "PARTIAL", "CHANGED_AFTER_WRITE"}


def test_run_finds_drift_and_report_matches_the_mock_shape(tenant_a, pm, fake):
    ok = succeeded(tenant_a, "PO-1", {"expected_date": "2026-12-20"})
    drift = succeeded(tenant_a, "PO-2", {"expected_date": "2026-12-07"})
    gone = succeeded(tenant_a, "PO-3", {"expected_date": "2026-12-07"})
    # a failed execution is never reconciled
    make_execution(
        tenant_a,
        approval=make_approval(tenant_a, rec=make_rec(tenant_a)),
        status="FAILED",
        request_payload={"po_id": "PO-4", "change": {"expected_date": "2026-12-07"}},
    )
    erp_stub = fake({"PO-1": po("PO-1"), "PO-2": po("PO-2", due="2026-12-12")})

    r = pm.post(RUN)
    assert r.status_code == 202, r.content
    run = r.json()["run"]
    assert set(run) == {
        "id", "started_at", "finished_at", "trigger", "checked_count", "drift_count",
        "drift_by_kind", "status",
    }
    assert run["id"].startswith("REC-RUN-") and run["trigger"] == "ON_DEMAND"
    assert run["status"] == "COMPLETED" and run["checked_count"] == 3 and run["drift_count"] == 2
    assert run["drift_by_kind"] == {"MISSING": 1, "PARTIAL": 0, "CHANGED_AFTER_WRITE": 1}
    assert erp_stub.closed
    assert all(h["X-Tenant-ID"] == "TEN-A" for _, _, h in erp_stub.calls)  # read-only, per tenant

    rep = pm.get(URL).json()
    assert rep["run"]["id"] == run["id"] and rep["count"] == 2
    item = next(i for i in rep["results"] if i["execution_id"] == drift.pk)
    assert item == {
        "execution_id": drift.pk, "case_id": drift.approval.risk_case_id, "po_id": "PO-2",
        "kind": "CHANGED_AFTER_WRITE", "expected": {"expected_date": "2026-12-07"},
        "actual": {"expected_date": "2026-12-12"}, "detected_at": item["detected_at"],
        "status": "OPEN",
    }
    assert {i["execution_id"] for i in rep["results"]} == {drift.pk, gone.pk}
    assert ok.pk not in {i["execution_id"] for i in rep["results"]}

    ev = AuditEvent.objects.get(action="reconciliation.run")
    assert ev.entity_id == run["id"] and ev.data["drift_count"] == 2 and ev.tenant_id == "TEN-A"


def test_later_run_resolves_fixed_drift_and_keeps_the_rest(tenant_a, pm, fake):
    drift = succeeded(tenant_a, "PO-2", {"expected_date": "2026-12-07"})
    succeeded(tenant_a, "PO-3", {"expected_date": "2026-12-07"})
    fake({"PO-2": po("PO-2", due="2026-12-12")})
    pm.post(RUN)
    first = {i.execution_id: i.detected_at for i in DriftItem.objects.all()}
    fake({"PO-2": po("PO-2", due="2026-12-07")})  # fixed by a new approved change; PO-3 still gone
    run = pm.post(RUN).json()["run"]
    assert run["drift_count"] == 1 and run["drift_by_kind"]["MISSING"] == 1
    fixed = DriftItem.objects.get(execution=drift)
    assert fixed.status == "RESOLVED" and fixed.resolved_at
    assert fixed.detected_at == first[drift.pk]
    rep = pm.get(URL + "?status=OPEN").json()
    assert rep["count"] == 1 and rep["results"][0]["kind"] == "MISSING"
    assert pm.get(URL + "?status=RESOLVED").json()["count"] == 1
    assert pm.get(URL + "?kind=PARTIAL").json()["count"] == 0
    fake({"PO-2": po("PO-2", due="2026-12-12")})  # drifts again: reopened
    pm.post(RUN)
    assert DriftItem.objects.get(execution=drift).status == "OPEN"


def test_filters_pagination_and_validation(tenant_a, pm, fake):
    for n in range(3):
        succeeded(tenant_a, f"PO-{n}", {"expected_date": "2026-12-07"})
    fake({})
    pm.post(RUN)
    page = pm.get(URL + "?page_size=2").json()
    assert page["count"] == 3 and len(page["results"]) == 2 and page["next"]
    assert len(pm.get(URL + "?page_size=2&page=2").json()["results"]) == 1
    assert pm.get(URL + "?page=9").status_code == 404
    future = (timezone.now() + timedelta(days=1)).date().isoformat()
    assert pm.get(URL + f"?from={future}").json()["count"] == 0
    assert pm.get(URL + f"?to={future}").json()["count"] == 3
    for q in ("kind=NOPE", "status=NOPE", "from=never", "to=never"):
        r = pm.get(URL + "?" + q)
        assert r.status_code == 400 and r.json()["error"]["code"] == "VALIDATION_ERROR", q


def test_erp_down_fails_the_run_without_changing_findings(tenant_a, pm, fake):
    drift = succeeded(tenant_a, "PO-2", {"expected_date": "2026-12-07"})
    fake({"PO-2": po("PO-2", due="2026-12-12")})
    pm.post(RUN)
    fake({}, fail=httpx.ConnectError("refused http://secret-host"))
    r = pm.post(RUN)
    assert r.status_code == 202 and r.json()["run"]["status"] == "FAILED"
    run = ReconciliationRun.objects.first()
    assert run.status == "FAILED" and "secret" not in run.error and run.finished_at
    assert DriftItem.objects.get(execution=drift).status == "OPEN"
    assert AuditEvent.objects.filter(action="reconciliation.run").count() == 2


def test_run_in_flight_is_409_and_stale_run_does_not_block(tenant_a, pm, fake):
    live = ReconciliationRun.objects.create(tenant=tenant_a, trigger="ON_DEMAND")
    r = pm.post(RUN)
    assert r.status_code == 409 and r.json()["error"]["code"] == "CONFLICT"
    assert ReconciliationRun.objects.count() == 1
    assert pm.get(URL).json()["run"]["status"] == "RUNNING"
    ReconciliationRun.objects.filter(pk=live.pk).update(
        started_at=timezone.now() - timedelta(minutes=services.STALE_RUN_MINUTES + 1)
    )
    assert pm.post(RUN).status_code == 202
    live.refresh_from_db()
    assert live.status == "FAILED"


def test_tenants_are_isolated(tenant_a, tenant_b, pm, fake):
    succeeded(tenant_b, "PO-B", {"expected_date": "2026-12-07"})
    fake({})
    other = jwt_client(make_user(tenant_b, role="ADMIN", username="adm.b"))
    other.post(RUN)
    assert pm.get(URL).json()["count"] == 0
    run = pm.post(RUN).json()["run"]
    assert run["checked_count"] == 0  # tenant B's execution is not tenant A's
    assert other.get(URL).json()["count"] == 1


def test_only_admin_and_pm_and_matrix_roles(tenant_a, fake):
    roles = (("ADMIN", 200), ("PROCUREMENT_MANAGER", 200), ("OPS_MANAGER", 403), ("VIEWER", 403))
    for role, code in roles:
        c = jwt_client(make_user(tenant_a, role=role, username=f"u.{role}"))
        assert c.get(URL).status_code == code
        assert c.post(RUN).status_code == (202 if code == 200 else 403)


def test_scheduled_command(tenant_a, tenant_b, fake):
    from django.core.management import call_command

    succeeded(tenant_a, "PO-1", {"expected_date": "2026-12-07"})
    fake({})
    call_command("run_reconciliation", tenant="TEN-A")
    run = ReconciliationRun.objects.get()
    assert run.trigger == "SCHEDULED" and run.tenant_id == "TEN-A" and run.drift_count == 1
    assert Execution.objects.filter(tenant=tenant_b).count() == 0
