"""BoomiExecutionTrigger (U-10): dispatch, retry, sanitising, TC-06 approval re-check."""
import json
import logging

import httpx
import pytest
from django.conf import settings as dj_settings

from apps.audit.models import AuditEvent
from apps.core.models import Approval
from apps.integrations import execution_trigger as et
from apps.workflow.hooks import ExecutionRequest
from tests.boomi_helpers import BASE, Recorder, make_client
from tests.factories import make_approval, make_execution, make_rec

pytestmark = pytest.mark.django_db
EXE_KEY = "sgk-execute-api-secret-456"
CID = "2d68e761-19b2-4481-ae35-95fae61044b3"


def build(tenant, decision="APPROVE", status="RUNNING"):
    rec = make_rec(tenant, proposed_action={"type": "RESCHEDULE", "marker": "PAYLOAD-MARKER"})
    approval = make_approval(tenant, rec)
    exe = make_execution(tenant, approval, status=status)
    if decision != "APPROVE":  # the model forbids this state; bypass it to test the re-check
        Approval.objects.filter(pk=approval.pk).update(decision=decision)
    req = ExecutionRequest(
        execution_id=exe.pk, tenant_id=tenant.pk, risk_case_id=approval.risk_case_id,
        approval_id=approval.pk, recommendation_id=rec.pk, option_type=rec.option_type,
        proposed_action=rec.proposed_action, correlation_id=CID, attempt=1,
    )
    return exe, req


@pytest.fixture
def wire(monkeypatch, settings):
    settings.BOOMI_EXECUTE_API_KEY = EXE_KEY

    def _wire(script=(202,), **kw):
        rec = Recorder(script)
        client = make_client(rec, api_key=EXE_KEY, backoff_seconds=0, **kw)
        monkeypatch.setattr(et, "get_boomi_client", lambda *a, **k: client)
        return rec

    return _wire


def test_success_posts_payload_and_headers(tenant_a, wire):
    exe, req = build(tenant_a)
    rec = wire([202])
    et.BoomiExecutionTrigger().trigger(req)
    (r,) = rec.requests
    assert str(r.url) == BASE + dj_settings.BOOMI_EXECUTE_PATH.rstrip("/") + "/"
    assert r.headers["Idempotency-Key"] == exe.pk
    assert r.headers["X-Correlation-ID"] == CID
    assert r.headers["X-Api-Key"] == EXE_KEY
    assert r.headers["content-type"].startswith("application/json")
    body = json.loads(r.content)
    assert set(body) == {
        "execution_id", "tenant_id", "risk_case_id", "approval_id", "recommendation_id",
        "option_type", "proposed_action", "correlation_id", "attempt",
    }
    assert body["execution_id"] == exe.pk and body["attempt"] == 1


def test_5xx_retried_once_then_sanitised_error(tenant_a, wire, caplog):
    _, req = build(tenant_a)
    rec = wire([503])
    caplog.set_level(logging.DEBUG)
    with pytest.raises(et.ExecutionDispatchError) as err:
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 2
    assert "TRANSIENT" in str(err.value) and "503" in str(err.value)
    assert EXE_KEY not in str(err.value) + caplog.text
    assert "PAYLOAD-MARKER" not in str(err.value) + caplog.text


def test_retry_then_success(tenant_a, wire):
    _, req = build(tenant_a)
    rec = wire([502, 200])
    et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 2


def test_4xx_not_retried(tenant_a, wire):
    _, req = build(tenant_a)
    rec = wire([400])
    with pytest.raises(et.ExecutionDispatchError) as err:
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 1 and "VALIDATION" in str(err.value)


def test_secret_not_leaked_on_network_error(tenant_a, wire, caplog):
    _, req = build(tenant_a)
    wire([httpx.ConnectError(f"boom {EXE_KEY}")])
    caplog.set_level(logging.DEBUG)
    with pytest.raises(et.ExecutionDispatchError) as err:
        et.BoomiExecutionTrigger().trigger(req)
    assert EXE_KEY not in str(err.value) + caplog.text
    assert err.value.__cause__ is None


@pytest.mark.parametrize(
    "decision,status",
    [("REJECT", "RUNNING"), ("REQUEST_CHANGES", "RUNNING"), ("APPROVE", "SUCCEEDED"),
     ("APPROVE", "FAILED")],
)
def test_not_approved_never_calls_transport(tenant_a, wire, decision, status):  # TC-06
    _, req = build(tenant_a, decision=decision, status=status)
    rec = wire([202])
    with pytest.raises(et.ExecutionNotApproved):
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 0


def test_unknown_execution_or_other_tenant_refused(tenant_a, tenant_b, wire):
    _, req = build(tenant_a)
    rec = wire([202])
    other = ExecutionRequest(**{**req.__dict__, "tenant_id": tenant_b.pk})
    with pytest.raises(et.ExecutionNotApproved):
        et.BoomiExecutionTrigger().trigger(other)
    assert rec.calls == 0


def test_not_configured_behaves_like_stub(tenant_a, settings):
    settings.BOOMI_BASE_URL = ""
    _, req = build(tenant_a)
    et.BoomiExecutionTrigger().trigger(req)  # no exception, nothing sent
    assert AuditEvent.objects.filter(action="execution.dispatch_stubbed").count() == 1


def test_execute_key_falls_back_to_boomi_key(settings, monkeypatch):
    from apps.integrations import boomi

    settings.BOOMI_BASE_URL = BASE
    settings.BOOMI_API_KEY = "fallback-key"
    settings.BOOMI_EXECUTE_API_KEY = ""
    rec = Recorder([202])
    real = boomi.BoomiClient
    monkeypatch.setattr(
        boomi, "BoomiClient",
        lambda **kw: real(**{**kw, "transport": httpx.MockTransport(rec)}),
    )
    boomi.get_boomi_client().post_json("/x/", {}, CID, "k")
    assert rec.requests[0].headers["X-Api-Key"] == "fallback-key"
    boomi.get_boomi_client(api_key="exec-key").post_json("/x/", {}, CID, "k")
    assert rec.requests[1].headers["X-Api-Key"] == "exec-key"
