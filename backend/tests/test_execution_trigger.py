"""BoomiExecutionTrigger (U-10): dispatch, no retry, unknown outcome, sanitising, TC-06 re-check,
payload built from the database."""
import json
import logging

import httpx
import pytest
from django.conf import settings as dj_settings

from apps.audit.models import AuditEvent
from apps.core.models import Approval
from apps.integrations import boomi
from apps.integrations import execution_trigger as et
from apps.workflow.hooks import ExecutionRequest
from tests.boomi_helpers import BASE, Recorder
from tests.factories import make_approval, make_execution, make_rec

pytestmark = pytest.mark.django_db
EXE_KEY = "sgk-execute-api-secret-456"
CID = "2d68e761-19b2-4481-ae35-95fae61044b3"


def build(tenant, decision="APPROVE", status="RUNNING"):
    rec = make_rec(tenant, proposed_action={"type": "RESCHEDULE", "marker": "PAYLOAD-MARKER"})
    approval = make_approval(tenant, rec)
    exe = make_execution(tenant, approval, status=status, request_payload=rec.proposed_action)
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
    """Real get_boomi_client() (so the execution budget from settings applies) over a recorder."""
    settings.BOOMI_BASE_URL = BASE
    settings.BOOMI_API_KEY = "publish-key-not-used"
    settings.BOOMI_EXECUTE_API_KEY = EXE_KEY
    settings.BOOMI_BACKOFF_SECONDS = 0

    def _wire(script=(202,)):
        rec = Recorder(script)
        real = boomi.get_boomi_client
        monkeypatch.setattr(
            et, "get_boomi_client",
            lambda **k: real(transport=httpx.MockTransport(rec), sleep=lambda s: None, **k),
        )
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


def test_5xx_never_retried_sanitised_error(tenant_a, wire, caplog):
    _, req = build(tenant_a)
    rec = wire([503])
    caplog.set_level(logging.DEBUG)
    with pytest.raises(et.ExecutionDispatchError) as err:
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 1
    assert "TRANSIENT" in str(err.value) and "503" in str(err.value)
    assert EXE_KEY not in str(err.value) + caplog.text
    assert "PAYLOAD-MARKER" not in str(err.value) + caplog.text


def test_502_is_not_retried(tenant_a, wire):
    _, req = build(tenant_a)
    rec = wire([502, 200])
    with pytest.raises(et.ExecutionDispatchError):
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 1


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


def test_execution_uses_its_own_timeout_and_no_retries(tenant_a, settings, monkeypatch):
    settings.BOOMI_BASE_URL = BASE
    settings.BOOMI_EXECUTE_TIMEOUT = 40
    assert settings.BOOMI_TIMEOUT_READ == 5 and settings.BOOMI_MAX_RETRIES == 1
    seen = {}
    real = boomi.BoomiClient

    def spy(**kw):
        seen.update(kw)
        return real(**kw)

    monkeypatch.setattr(boomi, "BoomiClient", spy)
    rec = Recorder([202])
    monkeypatch.setattr(
        et, "get_boomi_client",
        lambda **k: boomi.get_boomi_client(transport=httpx.MockTransport(rec), **k),
    )
    _, req = build(tenant_a)
    et.BoomiExecutionTrigger().trigger(req)
    assert seen["timeout_read"] == 40 and seen["max_retries"] == 0


def test_basic_mode_uses_client_credentials_and_no_api_key_header(tenant_a, wire, settings):
    settings.BOOMI_AUTH_MODE = "basic"
    settings.BOOMI_API_KEY = "svc-user:svc-pass"
    _, req = build(tenant_a)
    rec = wire([202])
    et.BoomiExecutionTrigger().trigger(req)
    (r,) = rec.requests
    assert r.headers["Authorization"].startswith("Basic ")
    assert "X-Api-Key" not in r.headers
    assert EXE_KEY not in str(r.headers)


@pytest.mark.parametrize(
    "overrides",
    [
        {"BOOMI_AUTH_MODE": "bogus"},
        {"BOOMI_AUTH_MODE": "basic", "BOOMI_API_KEY": "no-colon-here"},
        {"BOOMI_BASE_URL": "https://user:pw@boomi.example.test"},
        {"BOOMI_BASE_URL": BASE + "?x=1"},
    ],
)
def test_misconfiguration_raises_never_stubs(tenant_a, wire, settings, overrides):
    _, req = build(tenant_a)
    rec = wire([202])
    for k, v in overrides.items():
        setattr(settings, k, v)
    with pytest.raises(et.ExecutionDispatchError) as err:
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 0
    assert "pw" not in str(err.value) and "no-colon-here" not in str(err.value)
    assert not AuditEvent.objects.filter(action="execution.dispatch_stubbed").exists()


@pytest.mark.parametrize("failure", [httpx.ReadTimeout("slow"), 504])
def test_unknown_outcome_one_post_no_exception_audited(tenant_a, wire, failure, caplog):
    exe, req = build(tenant_a)
    rec = wire([failure, 202])
    caplog.set_level(logging.DEBUG)
    et.BoomiExecutionTrigger().trigger(req)  # must not raise
    assert rec.calls == 1  # never retried
    exe.refresh_from_db()
    assert exe.status == "RUNNING" and exe.error_class is None
    (ev,) = AuditEvent.objects.filter(action="execution.dispatch_timeout")
    assert ev.entity_id == exe.pk
    assert EXE_KEY not in caplog.text and "PAYLOAD-MARKER" not in caplog.text


@pytest.mark.parametrize(
    "failure", [httpx.ConnectError("down"), httpx.ConnectTimeout("t"), 500, 400]
)
def test_other_failures_still_raise(tenant_a, wire, failure):
    _, req = build(tenant_a)
    rec = wire([failure])
    with pytest.raises(et.ExecutionDispatchError):
        et.BoomiExecutionTrigger().trigger(req)
    assert rec.calls == 1
    assert not AuditEvent.objects.filter(action="execution.dispatch_timeout").exists()


@pytest.mark.parametrize(
    "decision,status",
    [("REJECT", "RUNNING"), ("REQUEST_CHANGES", "RUNNING"), ("APPROVE", "SUCCEEDED"),
     ("APPROVE", "FAILED"), ("APPROVE", "PENDING")],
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


def test_approval_id_mismatch_refused(tenant_a, wire):
    _, req = build(tenant_a)
    rec = wire([202])
    other = ExecutionRequest(**{**req.__dict__, "approval_id": "APR-other"})
    with pytest.raises(et.ExecutionNotApproved):
        et.BoomiExecutionTrigger().trigger(other)
    assert rec.calls == 0


@pytest.mark.parametrize(
    "field,value",
    [("risk_case_id", "RC-x"), ("recommendation_id", "REC-x"), ("option_type", "OTHER"),
     ("attempt", 2)],
)
def test_other_request_mismatches_refused(tenant_a, wire, field, value):
    _, req = build(tenant_a)
    rec = wire([202])
    with pytest.raises(et.ExecutionNotApproved):
        et.BoomiExecutionTrigger().trigger(ExecutionRequest(**{**req.__dict__, field: value}))
    assert rec.calls == 0


def test_payload_comes_from_database_not_request(tenant_a, wire):
    exe, req = build(tenant_a)
    rec = wire([202])
    forged = ExecutionRequest(**{**req.__dict__, "proposed_action": {"type": "EVIL"}})
    et.BoomiExecutionTrigger().trigger(forged)
    body = json.loads(rec.requests[0].content)
    assert body["proposed_action"] == exe.request_payload
    assert body["proposed_action"]["marker"] == "PAYLOAD-MARKER"
    assert body["tenant_id"] == tenant_a.pk and body["attempt"] == exe.retry_count + 1


def test_not_configured_behaves_like_stub(tenant_a, settings):
    settings.BOOMI_BASE_URL = ""
    _, req = build(tenant_a)
    et.BoomiExecutionTrigger().trigger(req)  # no exception, nothing sent
    assert AuditEvent.objects.filter(action="execution.dispatch_stubbed").count() == 1


def test_execute_key_falls_back_to_boomi_key(settings, monkeypatch):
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
    boomi.get_boomi_client().post_json("/x/", {}, CID, "k", api_key="exec-key")
    assert rec.requests[1].headers["X-Api-Key"] == "exec-key"
