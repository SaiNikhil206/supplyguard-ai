"""N-15: POST /executions/{id}/retry, GET /integrations/erp-status, and the single ERP adapter."""
import httpx
import pytest

from apps.core.models import RiskCase
from apps.integrations import erp
from apps.intelligence import whatif
from tests import workflow_support as ws
from tests.factories import make_user
from tests.helpers import api_key_client, jwt_client
from tests.test_workflow_execution import failed_case
from tests.workflow_support import fake_triggers  # noqa: F401

S = RiskCase.Status


def retry_url(exe):
    return f"/api/v1/executions/{exe.pk}/retry"


# --- retry -----------------------------------------------------------------------------------
@pytest.mark.django_db
@pytest.mark.usefixtures("fake_triggers")
class TestRetryRoute:
    def test_retry_ok_reuses_execution_id(self, tenant_a, django_capture_on_commit_callbacks):
        case, pm, exe = failed_case(tenant_a)
        with django_capture_on_commit_callbacks(execute=True):
            r = jwt_client(pm).post(retry_url(exe), format="json")
        assert r.status_code == 200, r.content
        body = r.json()
        assert body["id"] == exe.pk and body["status"] == "RUNNING"
        assert body["retryable"] is False and body["finished_at"] is None
        assert body["recommendation_id"]
        case.refresh_from_db()
        exe.refresh_from_db()
        assert case.status == S.EXECUTING and exe.retry_count == 1
        # same Execution id = same ERP Idempotency-Key
        assert [(q.execution_id, q.attempt) for q in ws.EXEC_REQUESTS] == [(exe.pk, 2)]

    @pytest.mark.parametrize("kw", [{"error_class": "VALIDATION"}, {"error_class": "BUSINESS"}])
    def test_not_retryable_is_409(self, tenant_a, kw):
        case, pm, exe = failed_case(tenant_a, **kw)
        r = jwt_client(pm).post(retry_url(exe), format="json")
        assert r.status_code == 409 and r.json()["error"]["code"] == "CONFLICT"
        exe.refresh_from_db()
        assert exe.retry_count == 0

    def test_not_failed_is_409(self, tenant_a):
        case, pm, exe = failed_case(tenant_a, status="SUCCEEDED", error_class=None)
        assert jwt_client(pm).post(retry_url(exe), format="json").status_code == 409

    def test_retries_exhausted_is_409(self, tenant_a, settings):
        case, pm, exe = failed_case(tenant_a, retry_count=settings.EXECUTION_MAX_RETRIES)
        assert jwt_client(pm).post(retry_url(exe), format="json").status_code == 409

    def test_second_retry_is_409(self, tenant_a, django_capture_on_commit_callbacks):
        case, pm, exe = failed_case(tenant_a)
        c = jwt_client(pm)
        with django_capture_on_commit_callbacks(execute=True):
            assert c.post(retry_url(exe), format="json").status_code == 200
        assert c.post(retry_url(exe), format="json").status_code == 409
        exe.refresh_from_db()
        assert exe.retry_count == 1

    @pytest.mark.parametrize("role", ["ADMIN", "OPS_MANAGER", "VIEWER"])
    def test_other_roles_403(self, tenant_a, role):
        case, pm, exe = failed_case(tenant_a)
        r = jwt_client(make_user(tenant_a, role=role, username=f"u.{role}")).post(
            retry_url(exe), format="json"
        )
        assert r.status_code == 403
        exe.refresh_from_db()
        assert exe.retry_count == 0

    def test_system_key_403_anonymous_401(self, tenant_a):
        from rest_framework.test import APIClient

        case, pm, exe = failed_case(tenant_a)
        assert api_key_client(tenant_a).post(retry_url(exe), format="json").status_code == 403
        assert APIClient().post(retry_url(exe), format="json").status_code == 401

    def test_foreign_and_unknown_are_the_same_404(self, tenant_a, tenant_b):
        case, pm, exe = failed_case(tenant_a)
        other = make_user(tenant_b, role="PROCUREMENT_MANAGER", username="pm.b")
        foreign = jwt_client(other).post(retry_url(exe), format="json")
        unknown = jwt_client(other).post("/api/v1/executions/EXE-NOPE/retry", format="json")
        assert foreign.status_code == unknown.status_code == 404
        assert foreign.json()["error"]["code"] == "NOT_FOUND"
        exe.refresh_from_db()
        assert exe.retry_count == 0


@pytest.fixture(autouse=True)
def _http_erp_provider(settings):
    """These tests inject fake HTTP ERP clients, i.e. the `http` provider (N-20 default: django)."""
    settings.ERP_PROVIDER = "http"
    settings.ERP_DISPLAY_NAME = "Mock ERP"


# --- erp-status ------------------------------------------------------------------------------
ERP_URL = "/api/v1/integrations/erp-status"


class _Resp:
    def __init__(self, code, data=None):
        self.status_code, self._data = code, data

    def json(self):
        if self._data is None:
            raise ValueError("no json")
        return self._data


class _Client:
    def __init__(self, result):
        self.result, self.closed = result, False

    def get(self, path, **kw):
        assert path == "/health"
        if isinstance(self.result, Exception):
            raise self.result
        return self.result

    def close(self):
        self.closed = True


def test_health_connected():
    out = erp.erp_health(client=_Client(_Resp(200, {"status": "ok", "chaos": "none"})))
    assert out["status"] == "connected" and out["erp_type"] == "http"
    assert out["display_name"] == "Mock ERP" and out["last_error"] is None
    assert isinstance(out["latency_ms"], int) and out["last_sync_at"].endswith("Z")


def test_health_degraded_by_chaos_and_by_latency():
    out = erp.erp_health(client=_Client(_Resp(200, {"status": "ok", "chaos": "error_500"})))
    assert out["status"] == "degraded" and out["last_error"]
    ticks = iter([0.0, 3.0])
    out = erp.erp_health(client=_Client(_Resp(200, {"chaos": "none"})), clock=lambda: next(ticks))
    assert out["status"] == "degraded" and out["latency_ms"] == 3000


@pytest.mark.parametrize(
    "result,text",
    [
        (httpx.ReadTimeout("slow http://secret-host/?k=abc"), "timed out"),
        (httpx.ConnectError("refused http://secret-host"), "not reachable"),
        (_Resp(503, {}), "503"),
    ],
)
def test_health_down(result, text):
    out = erp.erp_health(client=_Client(result))
    assert out["status"] == "down" and text in out["last_error"]
    assert out["latency_ms"] is None and out["last_sync_at"] is None
    assert "secret" not in str(out)


@pytest.mark.django_db
def test_erp_status_route_and_no_key_leak(tenant_a, monkeypatch, settings):
    settings.ERP_API_KEY = "super-secret-erp-key"
    seen = {}

    def fake_client(base_url, api_key, timeout):
        seen["timeout"] = timeout
        return _Client(_Resp(200, {"status": "ok", "chaos": "none"}))

    monkeypatch.setattr(erp, "make_http_client", fake_client)
    admin = make_user(tenant_a, role="ADMIN", username="adm.erp")
    r = jwt_client(admin).get(ERP_URL)
    assert r.status_code == 200
    assert set(r.json()) == {
        "erp_type", "display_name", "status", "last_sync_at", "last_error", "latency_ms"
    }
    assert r.json()["status"] == "connected"
    assert "super-secret-erp-key" not in r.content.decode()
    assert seen["timeout"] <= erp.HEALTH_TIMEOUT_SECONDS


@pytest.mark.django_db
def test_erp_status_down_is_still_200(tenant_a, monkeypatch):
    monkeypatch.setattr(
        erp, "make_http_client", lambda *a, **k: _Client(httpx.ConnectError("refused"))
    )
    r = jwt_client(make_user(tenant_a, role="ADMIN", username="adm2")).get(ERP_URL)
    assert r.status_code == 200 and r.json()["status"] == "down"


# --- single adapter --------------------------------------------------------------------------
def test_whatif_uses_the_erp_adapter_only():
    import inspect

    assert whatif.fetch_snapshot is erp.fetch_snapshot
    assert whatif.make_http_client is erp.make_http_client
    assert whatif.ErpNotFound is erp.ErpNotFound
    assert "httpx" not in inspect.getsource(whatif)
