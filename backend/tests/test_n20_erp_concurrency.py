"""N-20: the ERP write under concurrency (row locks, stored idempotency). Postgres only:
    DATABASE_URL=postgres://... python -m pytest tests/test_n20_erp_concurrency.py
Skipped on SQLite."""

import importlib
from datetime import date

import pytest
from django.apps import apps as django_apps
from django.db import connection

from apps.core.models import ErpIdempotencyKey, PurchaseOrder
from apps.integrations import erp_store
from tests.factories import make_tenant
from tests.test_n20_erp_api import approve, world
from tests.test_workflow_concurrency import run_parallel

pytestmark = [
    pytest.mark.django_db(transaction=True),
    pytest.mark.skipif(connection.vendor != "postgresql", reason="needs Postgres row locks"),
]


@pytest.fixture(autouse=True)
def _reseed_id_sequences(transactional_db):
    migration = importlib.import_module("apps.core.migrations.0002_seed_id_sequences")
    migration.create_sequences(django_apps, None)


def test_same_key_twice_at_once_writes_once():
    tenant = make_tenant("TEN-CONC")
    world(tenant)
    change = {"expected_date": date(2027, 1, 15)}
    change["approval_id"] = approve(tenant, "PO-910000", {"expected_date": "2027-01-15"})

    def go():
        return erp_store.apply_change(tenant, "PO-910000", dict(change), "EXE-X")

    results = run_parallel(go, go, go)
    assert [r[0] for r in results] == ["ok"] * 3, results
    assert sorted(r[1].replayed for r in results) == [False, True, True]
    assert ErpIdempotencyKey.objects.filter(tenant=tenant, key="EXE-X").count() == 1


def test_two_splits_at_once_get_different_new_po_ids():
    tenant = make_tenant("TEN-CONC")
    _po, _sup, alt, _bad = world(tenant)
    other, *_ = world(tenant, 920000)
    jobs = []
    for n, po_id in enumerate(("PO-910000", "PO-920000")):
        change = {"supplier_id": alt.erp_id, "qty": 10}
        change["approval_id"] = approve(tenant, po_id, change)
        jobs.append(
            lambda po_id=po_id, change=change, n=n: erp_store.apply_change(
                tenant, po_id, dict(change), f"EXE-S{n}"
            )
        )
    results = run_parallel(*jobs)
    assert [r[0] for r in results] == ["ok", "ok"], results
    assert all(r[1].status == 200 for r in results), results
    new_ids = {r[1].body["created_po"]["po_id"] for r in results}
    assert len(new_ids) == 2
    assert PurchaseOrder.objects.filter(tenant=tenant, split_from_po_id__gt="").count() == 2


def test_two_keys_with_one_approval_apply_exactly_once():
    tenant = make_tenant("TEN-CONC")
    _po, _sup, alt, _bad = world(tenant)
    change = {"supplier_id": alt.erp_id, "qty": 10}
    change["approval_id"] = approve(tenant, "PO-910000", {"supplier_id": alt.erp_id, "qty": 10})
    jobs = [
        (lambda k=k: erp_store.apply_change(tenant, "PO-910000", dict(change), k))
        for k in ("EXE-1", "EXE-2", "EXE-3")
    ]
    results = run_parallel(*jobs)
    assert [r[0] for r in results] == ["ok"] * 3, results
    statuses = sorted(r[1].status for r in results)
    assert statuses == [200, 422, 422], statuses
    assert PurchaseOrder.objects.filter(tenant=tenant, split_from_po_id="PO-910000").count() == 1
    assert PurchaseOrder.objects.get(tenant=tenant, erp_id="PO-910000").lines.get().qty == 90
