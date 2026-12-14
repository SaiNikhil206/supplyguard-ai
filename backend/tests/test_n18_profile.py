"""N-18: PATCH /api/v1/me (own profile only)."""
import pytest

from apps.audit.models import AuditEvent
from tests.factories import make_user
from tests.helpers import jwt_client

pytestmark = pytest.mark.django_db
URL = "/api/v1/me"


@pytest.fixture
def user(tenant_a):
    return make_user(tenant_a, role="VIEWER", username="vera", name="Vera", email="v@example.com")


def test_get_me_has_profile_defaults(user):
    body = jwt_client(user).get(URL).json()
    assert body["phone"] == "" and body["job_title"] == ""
    assert body["notifications"] == {
        "critical_risk_email": True,
        "approval_requests": True,
        "weekly_digest": False,
    }


def test_patch_updates_fields_and_returns_the_me_shape(user):
    r = jwt_client(user).patch(
        URL,
        {
            "name": "  Vera Q  ",
            "email": "vera.q@example.com",
            "phone": "+91 555",
            "job_title": "Buyer",
            "notifications": {"weekly_digest": True},
        },
        format="json",
    )
    assert r.status_code == 200, r.content
    body = r.json()
    assert body["name"] == "Vera Q" and body["email"] == "vera.q@example.com"
    assert body["phone"] == "+91 555" and body["job_title"] == "Buyer"
    # partial: only the sent switch changed
    assert body["notifications"] == {
        "critical_risk_email": True,
        "approval_requests": True,
        "weekly_digest": True,
    }
    assert body["role"] == "VIEWER" and body["tenant"]["id"] == "TEN-A"
    assert jwt_client(user).get(URL).json() == body  # persisted
    ev = AuditEvent.objects.get(action="user.profile_updated")
    assert ev.entity_id == str(user.pk) and ev.tenant_id == "TEN-A"
    assert set(ev.data["fields"]) == {"name", "email", "phone", "job_title", "notifications"}


@pytest.mark.parametrize(
    "field,value",
    [
        ("role", "ADMIN"),
        ("tenant", "TEN-B"),
        ("tenant_id", "TEN-B"),
        ("username", "root"),
        ("id", "USR-000999"),
        ("is_superuser", True),
    ],
)
def test_privilege_and_identity_fields_are_refused(user, field, value):
    r = jwt_client(user).patch(URL, {field: value}, format="json")
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "VALIDATION_ERROR"
    assert field in r.json()["error"]["details"]
    user.refresh_from_db()
    assert user.role == "VIEWER" and user.tenant_id == "TEN-A" and user.username == "vera"
    assert not AuditEvent.objects.filter(action="user.profile_updated").exists()


@pytest.mark.parametrize(
    "body,field",
    [
        ({"name": "   "}, "name"),
        ({"email": "not-an-email"}, "email"),
        ({"notifications": {"nope": True}}, "notifications"),
        ({"notifications": {"weekly_digest": "yes please"}}, "notifications"),
    ],
)
def test_invalid_values_are_400(user, body, field):
    r = jwt_client(user).patch(URL, body, format="json")
    assert r.status_code == 400 and field in r.json()["error"]["details"]


def test_noop_patch_writes_no_audit(user):
    r = jwt_client(user).patch(URL, {"name": "Vera"}, format="json")
    assert r.status_code == 200
    assert not AuditEvent.objects.filter(action="user.profile_updated").exists()


def test_only_the_caller_is_changed(tenant_a, user):
    other = make_user(tenant_a, role="ADMIN", username="boss", name="Boss")
    jwt_client(user).patch(URL, {"name": "Changed"}, format="json")
    other.refresh_from_db()
    assert other.name == "Boss"


def test_put_and_delete_are_not_allowed(user):
    c = jwt_client(user)
    assert c.put(URL, {"name": "x"}, format="json").status_code == 405
    assert c.delete(URL).status_code == 405


def test_anonymous_is_401():
    from rest_framework.test import APIClient

    assert APIClient().patch(URL, {"name": "x"}, format="json").status_code == 401
