"""GET /api/v1/internal/executions/<id>/ - read-only verification for Boomi (U-10)."""
import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.audit.models import AuditEvent
from apps.core.models import Approval, Execution
from tests.factories import make_tenant
from tests.helpers import api_key_client, jwt_client, strip_cid
from tests.test_execution_callback import running_execution

pytestmark = pytest.mark.django_db
FIELDS = {
    "execution_id", "tenant_id", "status", "attempt", "risk_case_id", "recommendation_id",
    "option_type", "approval_id", "approval_decision", "proposed_action", "approved",
}


def url(execution_id):
    return f"/api/v1/internal/executions/{execution_id}/"


@pytest.fixture
def acme():
    return make_tenant("TEN-ACME")


@pytest.fixture
def key(acme):
    return api_key_client(acme)


def test_returns_the_verification_fields(key, acme):
    execution = running_execution(acme)
    execution.request_payload = {"po_id": "PO-1", "new_date": "2026-12-20"}
    execution.save()
    response = key.get(url(execution.id))
    assert response.status_code == 200, response.content
    body = response.json()
    assert set(body) == FIELDS
    approval = execution.approval
    assert body["execution_id"] == execution.id and body["tenant_id"] == "TEN-ACME"
    assert body["status"] == "RUNNING" and body["attempt"] == 1
    assert body["risk_case_id"] == approval.risk_case_id
    assert body["recommendation_id"] == approval.recommendation_id
    assert body["option_type"] == approval.recommendation.option_type
    assert body["approval_id"] == approval.id and body["approval_decision"] == "APPROVE"
    assert body["proposed_action"] == {"po_id": "PO-1", "new_date": "2026-12-20"}
    assert body["approved"] is True


def test_attempt_follows_retry_count(key, acme):
    execution = running_execution(acme, retry_count=2)
    assert key.get(url(execution.id)).json()["attempt"] == 3


def test_foreign_tenant_is_the_same_404_as_unknown(key):
    other = running_execution(make_tenant("TEN-OTHER"))
    foreign = key.get(url(other.id))
    unknown = key.get(url("EXE-NOPE"))
    assert foreign.status_code == unknown.status_code == 404
    assert strip_cid(foreign) == strip_cid(unknown)


@pytest.mark.parametrize("bad", ["x" * 21, "a b", "EXE-1;DROP", "%00", "a%00b", "..%2f"])
def test_malformed_id_is_the_same_404(key, bad):
    unknown = key.get(url("EXE-NOPE"))
    response = key.get(url(bad))
    assert response.status_code == 404
    assert strip_cid(response) == strip_cid(unknown)


def test_tenant_never_comes_from_the_request(key, acme):
    other = running_execution(make_tenant("TEN-OTHER"))
    r = key.get(url(other.id), {"tenant": "TEN-OTHER", "tenant_id": "TEN-OTHER"},
                HTTP_X_TENANT_ID="TEN-OTHER")
    assert r.status_code == 404


def test_missing_or_wrong_key_refused(acme):
    from rest_framework.test import APIClient

    execution = running_execution(acme)
    assert APIClient().get(url(execution.id)).status_code == 401
    bad = APIClient()
    bad.credentials(HTTP_X_API_KEY="sgk_" + "x" * 40)
    assert bad.get(url(execution.id)).status_code in (401, 403)


def test_human_user_is_refused(acme):
    from tests.factories import make_user

    execution = running_execution(acme)
    admin = jwt_client(make_user(acme, role="ADMIN"))
    assert admin.get(url(execution.id)).status_code == 403


def test_post_not_allowed(key, acme):
    assert key.post(url(running_execution(acme).id), {}, format="json").status_code in (403, 405)


@pytest.mark.parametrize("status", ["PENDING", "FAILED", "SUCCEEDED"])
def test_non_running_status_is_not_approved(key, acme, status):
    execution = running_execution(acme, status=status)
    body = key.get(url(execution.id)).json()
    assert body["status"] == status and body["approved"] is False


def test_rejected_approval_is_not_approved(key, acme):
    execution = running_execution(acme)
    # Execution.save() forbids it, so flip the decision underneath (tamper simulation)
    Approval.objects.filter(pk=execution.approval_id).update(decision="REJECT")
    body = key.get(url(execution.id)).json()
    assert body["approval_decision"] == "REJECT" and body["approved"] is False


def test_endpoint_writes_nothing(key, acme):
    execution = running_execution(acme)
    before = Execution.objects.filter(pk=execution.pk).values().get()
    audits = AuditEvent.objects.count()
    with CaptureQueriesContext(connection) as ctx:
        assert key.get(url(execution.id)).status_code == 200
        assert key.get(url("EXE-NOPE")).status_code == 404
    writes = [
        q["sql"] for q in ctx.captured_queries
        if q["sql"].lstrip().upper().startswith(("INSERT", "UPDATE", "DELETE"))
    ]
    # allow the credential's own bookkeeping (last-used stamp) but never executions/audit rows
    assert not [w for w in writes if "core_execution" in w or "audit" in w.lower()], writes
    assert Execution.objects.filter(pk=execution.pk).values().get() == before
    assert AuditEvent.objects.count() == audits


def test_response_has_no_secret_fields(key, acme):
    execution = running_execution(acme)
    text = key.get(url(execution.id)).content.decode()
    for word in ("response_payload", "error", "api_key", "sgk_", "password"):
        assert word not in text


def test_proposed_action_round_trips_unredacted(key, acme):
    payload = {"note": "Bearer abc", "other": "Basic xyz", "token": "keep-as-stored"}
    execution = running_execution(acme)
    execution.request_payload = payload
    execution.save()
    assert key.get(url(execution.id)).json()["proposed_action"] == payload


def test_verify_is_throttled_per_credential(acme, monkeypatch):
    from apps.integrations.throttles import CredentialScopedThrottle

    monkeypatch.setattr(
        CredentialScopedThrottle, "THROTTLE_RATES", {"execution_verify": "2/min"}
    )
    execution = running_execution(acme)
    first, other = api_key_client(acme, label="a"), api_key_client(acme, label="b")
    assert first.get(url(execution.id)).status_code == 200
    assert first.get(url(execution.id)).status_code == 200
    blocked = first.get(url(execution.id))
    assert blocked.status_code == 429 and blocked.json()["error"]["code"] == "RATE_LIMITED"
    assert other.get(url(execution.id)).status_code == 200  # own bucket
