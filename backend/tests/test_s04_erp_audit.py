"""S-04 / S7: denied cross-tenant ERP calls are audited as security.cross_tenant_denied."""

from __future__ import annotations

import pytest

from apps.audit.models import AuditEvent
from tests.helpers import api_key_client
from tests.test_n20_erp_api import URL, hdr, world

pytestmark = pytest.mark.django_db
ACTION = "security.cross_tenant_denied"


@pytest.fixture
def client(tenant_a):
    return api_key_client(tenant_a)


def test_tenant_header_mismatch_is_audited_for_the_key_tenant(tenant_a, tenant_b, client):
    world(tenant_a)
    assert client.get(f"{URL}/purchase-orders", **hdr(tenant_b)).status_code == 403
    ev = AuditEvent.objects.get(action=ACTION)
    assert ev.tenant_id == tenant_a.pk
    assert "PATCH" not in str(ev.data) and "secret" not in str(ev.data).lower()


def test_foreign_po_and_supplier_404_are_audited(tenant_a, tenant_b, client):
    world(tenant_a)
    world(tenant_b, 920000)
    assert client.get(f"{URL}/purchase-orders/PO-920000", **hdr(tenant_a)).status_code == 404
    assert client.get(f"{URL}/suppliers/SUP-920001", **hdr(tenant_a)).status_code == 404
    r = client.patch(
        f"{URL}/purchase-orders/PO-920000", {"expected_date": "2027-01-15"},
        format="json", **hdr(tenant_a, "k1"),
    )
    assert r.status_code in (404, 409, 403)
    events = AuditEvent.objects.filter(action=ACTION, tenant=tenant_a)
    assert events.count() >= 2
    assert all(set(e.data) <= {"path", "method"} for e in events)


def test_plain_missing_id_is_not_audited(tenant_a, client):
    world(tenant_a)
    assert client.get(f"{URL}/purchase-orders/PO-999999", **hdr(tenant_a)).status_code == 404
    assert not AuditEvent.objects.filter(action=ACTION).exists()
