"""U-10 end to end on the Django side: decision -> start_execution -> dispatch_execution ->
BoomiExecutionTrigger -> (fake) Boomi transport. TC-06: only an APPROVE reaches Boomi."""
import httpx
import pytest

from apps.audit.models import AuditEvent
from apps.core.models import Execution, RiskCase
from apps.integrations import boomi
from apps.integrations import execution_trigger as et
from apps.workflow import services
from tests.boomi_helpers import BASE, Recorder
from tests.factories import make_user
from tests.workflow_support import pending_case

pytestmark = pytest.mark.django_db
S = RiskCase.Status


@pytest.fixture
def boomi_flow(settings, monkeypatch):
    """The real trigger behind WORKFLOW_EXECUTION_TRIGGER, talking to a recording transport."""
    settings.WORKFLOW_EXECUTION_TRIGGER = (
        "apps.integrations.execution_trigger.BoomiExecutionTrigger"
    )
    settings.BOOMI_BASE_URL = BASE
    settings.BOOMI_API_KEY = "publish-key-not-used"
    settings.BOOMI_EXECUTE_API_KEY = "sgk-exec-flow-secret"
    settings.BOOMI_BACKOFF_SECONDS = 0

    def _wire(script):
        rec = Recorder(script)
        real = boomi.get_boomi_client
        monkeypatch.setattr(
            et, "get_boomi_client",
            lambda **k: real(transport=httpx.MockTransport(rec), sleep=lambda s: None, **k),
        )
        return rec

    return _wire


@pytest.fixture
def pm(tenant_a):
    return make_user(tenant_a, role="PROCUREMENT_MANAGER")


def decide(tenant, pm, decision, cbs):
    case, (rec,) = pending_case(tenant)
    with cbs(execute=True):
        result = services.record_decision(rec, decision, "because", user=pm)
    case.refresh_from_db()
    return case, result


@pytest.mark.parametrize("decision", ["REJECT", "REQUEST_CHANGES"])
def test_reject_and_request_changes_never_reach_boomi(
    tenant_a, pm, boomi_flow, django_capture_on_commit_callbacks, decision
):  # TC-06 (Django side)
    rec_transport = boomi_flow([202])
    case, result = decide(tenant_a, pm, decision, django_capture_on_commit_callbacks)
    assert rec_transport.calls == 0
    assert result.execution is None and not Execution.objects.exists()
    assert case.status in (S.REJECTED, S.ANALYZING)


def test_approve_200_leaves_case_executing_until_result(
    tenant_a, pm, boomi_flow, django_capture_on_commit_callbacks
):
    rec_transport = boomi_flow([200])
    case, result = decide(tenant_a, pm, "APPROVE", django_capture_on_commit_callbacks)
    exe = result.execution
    exe.refresh_from_db()
    assert rec_transport.calls == 1
    assert case.status == S.EXECUTING and exe.status == "RUNNING"
    assert rec_transport.requests[0].headers["Idempotency-Key"] == exe.pk

    services.record_execution_result(
        exe, outcome="SUCCEEDED", attempt=1, actor=services.SYSTEM,
        correlation_id=case.correlation_id,
    )
    case.refresh_from_db()
    assert case.status == S.RECOVERED


def test_approve_5xx_fails_execution_and_never_recovers(
    tenant_a, pm, boomi_flow, django_capture_on_commit_callbacks
):
    rec_transport = boomi_flow([500])
    case, result = decide(tenant_a, pm, "APPROVE", django_capture_on_commit_callbacks)
    exe = result.execution
    exe.refresh_from_db()
    assert rec_transport.calls == 1  # no retry of an ERP write
    assert case.status == S.EXECUTION_FAILED and case.status != S.RECOVERED
    assert exe.status == "FAILED" and exe.error_class == "DOWNSTREAM"
    assert not RiskCase.objects.filter(status=S.RECOVERED).exists()


def test_approve_read_timeout_leaves_execution_running_one_post(
    tenant_a, pm, boomi_flow, django_capture_on_commit_callbacks
):
    rec_transport = boomi_flow([httpx.ReadTimeout("slow"), 202])
    case, result = decide(tenant_a, pm, "APPROVE", django_capture_on_commit_callbacks)
    exe = result.execution
    exe.refresh_from_db()
    assert rec_transport.calls == 1
    assert exe.status == "RUNNING" and exe.error_class is None
    assert case.status == S.EXECUTING
    assert AuditEvent.objects.filter(
        action="execution.dispatch_timeout", entity_id=exe.pk
    ).count() == 1
