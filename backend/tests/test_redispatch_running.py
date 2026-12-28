"""U-11: stuck-RUNNING sweep + secrets never leak through the dispatch/Boomi failure path."""
import logging
from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.core.models import Execution, RiskCase
from apps.integrations import boomi
from tests import workflow_support as ws
from tests.boomi_helpers import SECRET, Recorder, make_client
from tests.factories import make_approval, make_execution, make_rec, make_user
from tests.workflow_support import case_in, fake_triggers  # noqa: F401

pytestmark = [pytest.mark.django_db, pytest.mark.usefixtures("fake_triggers")]
S = RiskCase.Status


def running(tenant, age=600, exe_status=Execution.Status.RUNNING, case_status=S.EXECUTING, **kw):
    case = case_in(tenant, case_status)
    pm = make_user(tenant, role="PROCUREMENT_MANAGER")
    approval = make_approval(tenant, make_rec(tenant, case, proposed_action={"a": 1}), pm)
    started = timezone.now() - timedelta(seconds=age)
    exe = make_execution(tenant, approval, status=exe_status, started_at=started, **kw)
    return case, exe


def test_old_running_is_redispatched_once_same_attempt(tenant_a):
    _, exe = running(tenant_a, retry_count=1)
    call_command("workflow_redispatch_running")
    assert len(ws.EXEC_REQUESTS) == 1
    assert ws.EXEC_REQUESTS[0].attempt == 2
    assert str(ws.EXEC_REQUESTS[0].execution_id) == str(exe.pk)
    exe.refresh_from_db()
    assert exe.retry_count == 1 and exe.status == Execution.Status.RUNNING
    ev = AuditEvent.objects.get(action="execution.redispatched")
    assert ev.data["attempt"] == 2 and ev.data["age_seconds"] >= 600


def test_recent_running_is_left_alone(tenant_a):
    running(tenant_a, age=10)
    call_command("workflow_redispatch_running")
    assert ws.EXEC_REQUESTS == []
    assert not AuditEvent.objects.filter(action="execution.redispatched").exists()


@pytest.mark.parametrize("status", ["FAILED", "SUCCEEDED", "PENDING"])
def test_other_statuses_are_skipped(tenant_a, status):
    running(tenant_a, exe_status=status)
    call_command("workflow_redispatch_running")
    assert ws.EXEC_REQUESTS == []


def test_case_not_executing_is_skipped(tenant_a):
    running(tenant_a, case_status=S.EXECUTION_FAILED)
    call_command("workflow_redispatch_running")
    assert ws.EXEC_REQUESTS == []


def test_max_is_respected_oldest_first(tenant_a):
    _, newer = running(tenant_a, age=300)
    _, oldest = running(tenant_a, age=900)
    _, middle = running(tenant_a, age=600)
    call_command("workflow_redispatch_running", "--max", "2")
    assert [str(r.execution_id) for r in ws.EXEC_REQUESTS] == [str(oldest.pk), str(middle.pk)]


def test_trigger_failure_does_not_stop_the_sweep(tenant_a, settings):
    settings.WORKFLOW_EXECUTION_TRIGGER = "tests.workflow_support.RaisingExecutionTrigger"
    _, a = running(tenant_a, age=900)
    _, b = running(tenant_a, age=800)
    call_command("workflow_redispatch_running")
    for exe in (a, b):
        exe.refresh_from_db()
        assert exe.status == Execution.Status.FAILED


def test_no_secret_in_logs_errors_or_audit_when_boomi_rejects(tenant_a, settings, caplog):
    """A Boomi 401 through dispatch_execution: the API key must not appear anywhere."""
    caplog.set_level(logging.DEBUG)
    rec = Recorder([401])

    class BoomiLikeTrigger:
        def trigger(self, request):
            make_client(rec, api_key=SECRET).publish_event(
                {"event_id": "E1", "tenant_id": request.tenant_id}, request.correlation_id
            )

    ws.BoomiLikeTrigger = BoomiLikeTrigger
    settings.WORKFLOW_EXECUTION_TRIGGER = "tests.workflow_support.BoomiLikeTrigger"
    try:
        _, exe = running(tenant_a)
        call_command("workflow_redispatch_running")
    finally:
        del ws.BoomiLikeTrigger
    exe.refresh_from_db()
    assert exe.status == Execution.Status.FAILED
    assert rec.calls == 1  # 401 is not retried
    assert caplog.records
    assert SECRET not in caplog.text
    assert SECRET not in (exe.error or "")
    audit_text = " ".join(str(e.data) for e in AuditEvent.objects.all())
    assert SECRET not in audit_text
    assert boomi.AUTH  # classification constant exists (client tests cover 400/401/403)
