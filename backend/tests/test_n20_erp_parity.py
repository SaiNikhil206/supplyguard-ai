"""N-20 parity: the ERP inside Django answers like mock-erp on the same seed.

Both run on data/seed: mock-erp in-process (FastAPI TestClient), Django through `/api/v1/erp/`
with a SYSTEM API key and X-Tenant-ID. Reads must be identical (any tenant, filter, error); the
PATCH sequence (reschedule, reassign, split, every refusal) must give the same status, body and
resulting data. The only deliberate differences are Django's: X-Tenant-ID is required on reads
too, an approved `approval_id` is required to write, and ids are per tenant (see CONTRACTS s5).
"""

from __future__ import annotations

import copy
import sys
from datetime import date, timedelta

import pytest
from django.core.management import call_command

from apps.core.models import Recommendation
from tests.factories import make_approval, make_case, make_rec, make_user
from tests.helpers import api_key_client

from .governance.support import ROOT

sys.path.insert(0, str(ROOT / "mock-erp"))
from app.main import app as erp_app  # noqa: E402
from app.main import store as mock_store  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

pytestmark = pytest.mark.django_db
BASE = "/api/v1/erp"


@pytest.fixture
def both():
    from apps.tenants.models import Tenant

    call_command("load_seed", verbosity=0)
    mock_store.reset()
    mock = TestClient(erp_app)
    tenant_ids = [t["tenant_id"] for t in mock_store.tenants.values()]
    clients = {t: api_key_client(Tenant.objects.get(pk=t)) for t in tenant_ids}
    yield mock, clients, tenant_ids
    mock_store.reset()


def _django(clients, tenant, method, path, params=None, json=None, headers=None):
    h = {"HTTP_X_TENANT_ID": tenant}
    for k, v in (headers or {}).items():
        h["HTTP_" + k.upper().replace("-", "_")] = v
    c = clients[tenant]
    if method == "GET":
        return c.get(BASE + path, params, **h)
    send = c.post if method == "POST" else c.patch
    return send(BASE + path, json, format="json", **h)


def _mock(mock, tenant, method, path, params=None, json=None, headers=None):
    h = {"X-Tenant-ID": tenant, **(headers or {})}
    if method == "GET":
        return mock.get("/erp" + path, params=params, headers=h)
    send = mock.post if method == "POST" else mock.patch
    return send("/erp" + path, json=json, headers=h)


def _strip(body):
    body = copy.deepcopy(body)
    if isinstance(body, dict):
        body.get("error", {}).pop("correlation_id", None)
        for po in (body.get("po"), body.get("created_po")):
            if po and po.get("last_change"):
                po["last_change"].pop("changed_at", None)
        if body.get("last_change"):
            body["last_change"].pop("changed_at", None)
    return body


def test_reads_match_mock(both):
    mock, clients, tenant_ids = both
    for t in tenant_ids:
        suppliers = [s for s in mock_store.suppliers.values() if s["tenant_id"] == t]
        items = sorted({i["item_id"] for i in mock_store.inventory if i["tenant_id"] == t})
        queries = [("/suppliers/" + s["supplier_id"], None) for s in suppliers] + [
            ("/purchase-orders", None),
            ("/purchase-orders", {"status": "OPEN"}),
            ("/purchase-orders", {"status": "RECEIVED"}),
            ("/purchase-orders", {"status": "CANCELLED"}),
            ("/purchase-orders", {"supplier_id": suppliers[0]["supplier_id"]}),
            ("/purchase-orders", {"supplier_id": suppliers[3]["supplier_id"], "status": "OPEN"}),
            ("/inventory", None),
            ("/alternate-suppliers", None),
            ("/alternate-suppliers", {"qualified": "true"}),
            ("/alternate-suppliers", {"qualified": "false"}),
            ("/shipments", None),
            ("/shipments", {"status": "IN_TRANSIT"}),
        ]
        queries += [("/inventory", {"item_id": i}) for i in items]
        queries += [("/alternate-suppliers", {"item_id": i}) for i in items]
        queries += [("/inventory", {"item_id": items[0], "location_id": "DC-PUNE"})]
        pos = [p for p in mock_store.pos.values() if p["tenant_id"] == t]
        queries += [("/purchase-orders/" + p["po_id"], None) for p in pos]
        queries += [
            ("/shipments", {"po_id": s["po_id"]})
            for s in mock_store.shipments
            if s["tenant_id"] == t
        ]
        for path, params in queries:
            m = _mock(mock, t, "GET", path, params)
            d = _django(clients, t, "GET", path, params)
            assert d.status_code == m.status_code == 200, (t, path, params, d.content)
            assert d.json() == m.json(), (t, path, params)


def test_read_errors_match_mock(both):
    mock, clients, tenant_ids = both
    a, b = tenant_ids
    other_supplier = next(
        s["supplier_id"] for s in mock_store.suppliers.values() if s["tenant_id"] == b
    )
    other_po = next(p["po_id"] for p in mock_store.pos.values() if p["tenant_id"] == b)
    cases = [
        ("/suppliers/SUP-999999", None),
        ("/suppliers/" + other_supplier, None),  # another tenant's row
        ("/purchase-orders/PO-999999", None),
        ("/purchase-orders/" + other_po, None),
        ("/purchase-orders", {"status": "BOGUS"}),
        ("/purchase-orders", {"supplier_id": "nope"}),
        ("/shipments", {"po_id": "nope"}),
    ]
    for path, params in cases:
        m = _mock(mock, a, "GET", path, params)
        d = _django(clients, a, "GET", path, params)
        assert d.status_code == m.status_code, (path, params)
        dj, mj = _strip(d.json()), _strip(m.json())
        assert dj["error"]["code"] == mj["error"]["code"]
        if m.status_code == 404:
            assert dj == mj


def _approve(tenant_id, po_id, change):
    """What the workflow stores for an approved option: APPROVE + APPROVED recommendation."""
    from apps.tenants.models import Tenant

    tenant = Tenant.objects.get(pk=tenant_id)
    case = make_case(tenant)
    rec = make_rec(
        tenant,
        case,
        status=Recommendation.Status.APPROVED,
        proposed_action={"po_id": po_id, "change": change},
    )
    return make_approval(tenant, rec, user=make_user(tenant, username=f"u{rec.pk}")).pk


def _plan(tenant_id):
    """(po_id, change) steps that reach every branch of the write rules."""
    t = tenant_id
    sup_of = {p["po_id"]: p["supplier_id"] for p in mock_store.pos.values()}
    alt = [a for a in mock_store.alternates if a["tenant_id"] == t and a["qualified"]]
    unqualified = [a for a in mock_store.alternates if a["tenant_id"] == t and not a["qualified"]]
    open_pos = [p for p in mock_store.pos.values() if p["tenant_id"] == t and p["status"] == "OPEN"]

    def with_alt(multi, qty_min=0, used=()):
        for p in open_pos:
            if p["po_id"] in used or (len(p["lines"]) > 1) != multi:
                continue
            for ln in p["lines"]:
                for a in alt:
                    if (
                        a["item_id"] == ln["item_id"]
                        and a["supplier_id"] != p["supplier_id"]
                        and ln["qty"] > qty_min
                    ):
                        return p, ln, a
        return None

    steps = []
    p = open_pos[0]
    d = (date.fromisoformat(p["order_date"]) + timedelta(days=60)).isoformat()
    steps += [
        (p["po_id"], {"expected_date": d}),  # RESCHEDULE
        (p["po_id"], {"expected_date": "2000-01-01"}),  # before order date
        (p["po_id"], {}),  # nothing
        (p["po_id"], {"qty": 5}),  # qty w/o supplier
        (p["po_id"], {"supplier_id": sup_of[p["po_id"]]}),  # same supplier
        (p["po_id"], {"supplier_id": "SUP-999999"}),  # unknown supplier
        ("PO-999999", {"expected_date": d}),  # unknown PO
    ]
    single = with_alt(False, 10, used={p["po_id"]})
    p1, ln1, a1 = single
    steps.append(
        (p1["po_id"], {"supplier_id": a1["supplier_id"], "qty": ln1["qty"] + 1})
    )  # too many
    steps.append((p1["po_id"], {"supplier_id": a1["supplier_id"], "qty": 5, "item_id": "ITM-NONE"}))
    steps.append((p1["po_id"], {"supplier_id": a1["supplier_id"], "qty": 5}))  # SPLIT
    steps.append(
        (p1["po_id"], {"supplier_id": a1["supplier_id"], "qty": ln1["qty"] - 5, "expected_date": d})
    )  # SPLIT again
    p2, ln2, a2 = with_alt(False, 0, used={p["po_id"], p1["po_id"]})
    steps.append(
        (p2["po_id"], {"supplier_id": a2["supplier_id"], "qty": ln2["qty"]})
    )  # REASSIGN by qty
    p3, ln3, a3 = with_alt(False, 0, used={p["po_id"], p1["po_id"], p2["po_id"]})
    steps.append(
        (p3["po_id"], {"supplier_id": a3["supplier_id"], "expected_date": d})
    )  # REASSIGN + date
    multi = with_alt(True)
    if multi:
        pm, lnm, am = multi
        steps.append((pm["po_id"], {"supplier_id": am["supplier_id"], "qty": 1}))  # needs item_id
        steps.append(
            (
                pm["po_id"],
                {"supplier_id": am["supplier_id"], "qty": lnm["qty"], "item_id": lnm["item_id"]},
            )
        )  # SPLIT whole line
    if unqualified:
        u = unqualified[0]
        host = next(
            (
                q
                for q in open_pos
                if any(ln["item_id"] == u["item_id"] for ln in q["lines"])
                and q["supplier_id"] != u["supplier_id"]
                and len(q["lines"]) == 1
                and q["po_id"] not in {p["po_id"], p1["po_id"], p2["po_id"], p3["po_id"]}
            ),
            None,
        )
        if host:
            steps.append((host["po_id"], {"supplier_id": u["supplier_id"]}))  # not qualified
    closed = next(
        (q for q in mock_store.pos.values() if q["tenant_id"] == t and q["status"] != "OPEN"), None
    )
    if closed:
        steps.append((closed["po_id"], {"expected_date": d}))  # not OPEN
    return steps


def test_patch_sequence_matches_mock(both):
    mock, clients, tenant_ids = both
    t = tenant_ids[0]
    steps = _plan(t)
    assert len(steps) >= 14
    for n, (po_id, change) in enumerate(steps):
        key = f"KEY-{n}"
        verb = "POST" if n % 2 else "PATCH"  # POST is the same change (Boomi has no PATCH)
        approval = _approve(t, po_id, change)
        body = dict(change, approval_id=approval, reason="parity")
        m = _mock(
            mock,
            t,
            verb,
            "/purchase-orders/" + po_id,
            json=body,
            headers={"Idempotency-Key": key},
        )
        d = _django(
            clients,
            t,
            verb,
            "/purchase-orders/" + po_id,
            json=body,
            headers={"Idempotency-Key": key},
        )
        mj, dj = _strip(m.json()), _strip(d.json())
        assert d.status_code == m.status_code, (n, po_id, change, dj, mj)
        if m.status_code == 200:
            mj["idempotency_key"] = dj["idempotency_key"] = "k"
            assert dj == mj, (n, po_id, change)
        else:
            assert dj["error"]["code"] == mj["error"]["code"], (n, change)
            assert dj["error"]["message"] == mj["error"]["message"], (n, change)
            assert dj["error"]["details"] == mj["error"]["details"], (n, change)
    # the resulting data is identical, too
    for path in ("/purchase-orders",):
        m = _mock(mock, t, "GET", path).json()
        d = _django(clients, t, "GET", path).json()
        assert _strip_list(d) == _strip_list(m)


def _strip_list(body):
    body = copy.deepcopy(body)
    for po in body["results"]:
        if po.get("last_change"):
            po["last_change"].pop("changed_at", None)
    return body


def test_adapter_snapshot_matches_http_provider(both):
    """what-if / reconciliation reads: the in-process client gives what the HTTP client gets."""
    from apps.integrations import erp

    mock, _clients, tenant_ids = both
    t = tenant_ids[0]
    local = erp.DjangoErpClient()
    for sup in [s for s in mock_store.suppliers.values() if s["tenant_id"] == t][:6]:
        a = erp.fetch_snapshot(local, sup["supplier_id"], t, None)
        b = erp.fetch_snapshot(mock, sup["supplier_id"], t, None)
        assert a == b
    po = next(p for p in mock_store.pos.values() if p["tenant_id"] == t)
    budget = erp.new_budget(2.0, 5.0)
    assert erp.fetch_purchase_order(local, po["po_id"], t, None, budget) == po
    with pytest.raises(erp.ErpNotFound):
        erp.fetch_purchase_order(local, "PO-999999", t, None, budget)
    other = next(p["po_id"] for p in mock_store.pos.values() if p["tenant_id"] != t)
    with pytest.raises(erp.ErpNotFound):
        erp.fetch_purchase_order(local, other, t, None, budget)
    with pytest.raises(erp.ErpNotFound):
        erp.fetch_snapshot(local, "SUP-999999", t, None)
