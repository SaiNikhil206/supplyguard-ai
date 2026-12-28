"""Single ERP adapter (S-06 b): the only module in the backend that talks to the ERP.

what-if reads (`fetch_snapshot`), reconciliation reads and the ERP health probe (`erp_health`,
used by GET /integrations/erp-status) all go through here.

Provider (settings.ERP_PROVIDER, N-20):
  django (default)  the ERP is Django's own tables. `make_http_client` then returns an in-process
                    client with the same `get()` as httpx that calls `erp_store` directly: no HTTP
                    request, not even to ourselves, and the reads are the same code Boomi gets
                    under /api/v1/erp/.
  http              today's behaviour: httpx against ERP_BASE_URL (a real ERP, or mock-erp).
Read-only. The API key is sent as X-Api-Key and is never logged, returned or put in an error text.
"""

from __future__ import annotations

import logging
import re
import time
from datetime import UTC, datetime

import httpx
from django.conf import settings

from apps.intelligence import impact

logger = logging.getLogger(__name__)

DEFAULT_DISPLAY_NAMES = {"django": "SupplyGuard ERP (built-in)", "http": "External ERP"}
DEFAULT_TARGET_SYSTEMS = {"django": "supplyguard-erp", "http": "external-erp"}
HEALTH_TIMEOUT_SECONDS = 2.0
DEGRADED_LATENCY_MS = 1500


class ErpError(Exception):
    """Base for ERP read failures."""


class ErpNotFound(ErpError):
    """The ERP has no such supplier for this tenant."""


class ErpTimeout(ErpError):
    pass


class ErpUnavailable(ErpError):
    pass


def provider() -> str:
    return settings.ERP_PROVIDER


def display_name() -> str:
    return settings.ERP_DISPLAY_NAME or DEFAULT_DISPLAY_NAMES[provider()]


def target_system() -> str:
    """Value stored in Execution.target_system: where the approved change is written."""
    return settings.ERP_TARGET_SYSTEM or DEFAULT_TARGET_SYSTEMS[provider()]


class _LocalResponse:
    """The part of an httpx response the adapter reads."""

    def __init__(self, status_code: int, payload):
        self.status_code = status_code
        self._payload = payload

    def json(self):
        return self._payload


_LOCAL_ROUTES = (
    (re.compile(r"^/erp/suppliers/([^/]+)$"), "supplier"),
    (re.compile(r"^/erp/purchase-orders$"), "pos"),
    (re.compile(r"^/erp/purchase-orders/([^/]+)$"), "po"),
    (re.compile(r"^/erp/inventory$"), "inventory"),
    (re.compile(r"^/erp/alternate-suppliers$"), "alternates"),
    (re.compile(r"^/erp/shipments$"), "shipments"),
)


class DjangoErpClient:
    """In-process stand-in for `httpx.Client` (ERP_PROVIDER=django): `get(path, params, headers)`
    answers from the database through `erp_store`, with the status codes of the HTTP API."""

    def get(self, path, params=None, headers=None, timeout=None):
        from . import erp_store as store

        params = {k: v for k, v in (params or {}).items() if v is not None}
        tenant_id = (headers or {}).get("X-Tenant-ID")
        try:
            if not tenant_id:
                raise store.ErpApiError("VALIDATION_ERROR", "X-Tenant-ID header is required")
            store.check_tenant(tenant_id)
            for pattern, name in _LOCAL_ROUTES:
                match = pattern.match(path)
                if match:
                    return _LocalResponse(200, self._read(store, name, match, tenant_id, params))
            raise store.ErpApiError("NOT_FOUND", f"no such ERP path {path}")
        except store.ErpApiError as exc:
            return _LocalResponse(exc.status_code, exc.body(None))

    @staticmethod
    def _read(store, name, match, tenant_id, params):
        if name == "supplier":
            return store.get_supplier(tenant_id, match.group(1))
        if name == "po":
            return store.get_po(tenant_id, match.group(1))
        if name == "pos":
            return store.page(
                store.list_pos(tenant_id, params.get("supplier_id"), params.get("status"))
            )
        if name == "inventory":
            return store.page(
                store.list_inventory(tenant_id, params.get("item_id"), params.get("location_id"))
            )
        if name == "alternates":
            qualified = params.get("qualified")
            if isinstance(qualified, str):
                qualified = qualified.lower() == "true"
            return store.page(store.list_alternates(tenant_id, params.get("item_id"), qualified))
        shipments = store.list_shipments(tenant_id, params.get("po_id"), params.get("status"))
        return store.page(shipments)

    def close(self):
        pass


def make_http_client(base_url: str, api_key: str, timeout: float):
    """The ERP client for the configured provider (kept under its old name: callers and tests
    use it). `http` -> httpx client; `django` -> in-process client, base_url/api_key unused."""
    if provider() == "django":
        return DjangoErpClient()
    headers = {"X-Api-Key": api_key} if api_key else {}
    return httpx.Client(base_url=base_url, headers=headers, timeout=timeout)


class _Budget:
    """Total time allowed for all sequential ERP calls (clock injectable for tests)."""

    def __init__(self, per_call: float, total: float, clock=time.monotonic):
        self.per_call = per_call
        self.clock = clock
        self.deadline = clock() + total

    def next_timeout(self) -> float:
        left = self.deadline - self.clock()
        if left <= 0:
            raise ErpTimeout("ERP time budget used up")
        return min(self.per_call, left)


def _get(client, path, tenant_id, correlation_id, budget: _Budget, params=None):
    headers = {"X-Tenant-ID": tenant_id}
    if correlation_id:
        headers["X-Correlation-ID"] = correlation_id
    try:
        resp = client.get(path, params=params, headers=headers, timeout=budget.next_timeout())
    except httpx.TimeoutException as exc:
        raise ErpTimeout("ERP did not answer in time") from exc
    except httpx.HTTPError as exc:
        raise ErpUnavailable("ERP is not reachable") from exc
    if resp.status_code == 404:
        raise ErpNotFound(path)
    if resp.status_code != 200:
        logger.warning("ERP %s answered %s", path, resp.status_code)
        raise ErpUnavailable(f"ERP answered {resp.status_code}")
    try:
        return resp.json()
    except ValueError as exc:
        raise ErpUnavailable("ERP returned invalid JSON") from exc


def fetch_snapshot(
    client,
    supplier_id: str,
    tenant_id: str,
    correlation_id: str | None,
    *,
    per_call_timeout: float = 2.0,
    total_timeout: float = 2.5,
    clock=time.monotonic,
) -> dict:
    """Fresh read-only snapshot: supplier, its OPEN POs, inventory + alternates for their items.

    Only a 404 on the supplier means "supplier not found". A 404 on the PO list is a broken ERP
    (502); a 404 on inventory / alternates becomes an empty list plus a `fetch_gaps` entry.
    """
    budget = _Budget(per_call_timeout, total_timeout, clock)
    supplier = _get(client, f"/erp/suppliers/{supplier_id}", tenant_id, correlation_id, budget)
    try:
        pos = _get(
            client,
            "/erp/purchase-orders",
            tenant_id,
            correlation_id,
            budget,
            {"supplier_id": supplier_id, "status": "OPEN"},
        )
    except ErpNotFound as exc:
        raise ErpUnavailable("ERP purchase-order list not found") from exc
    item_ids = sorted({ln["item_id"] for po in impact.rows(pos) for ln in po.get("lines") or []})
    inventory: list[dict] = []
    alternates: list[dict] = []
    fetch_gaps: list[str] = []
    for item in item_ids:
        for path, bucket, label in (
            ("/erp/inventory", inventory, "inventory"),
            ("/erp/alternate-suppliers", alternates, "alternate suppliers"),
        ):
            try:
                bucket += impact.rows(
                    _get(client, path, tenant_id, correlation_id, budget, {"item_id": item})
                )
            except ErpNotFound:
                fetch_gaps.append(f"ERP returned 404 for {label} of {item}; treated as none")
    return {
        "supplier": supplier,
        "purchase_orders": impact.rows(pos),
        "inventory": inventory,
        "alternate_suppliers": alternates,
        "fetch_gaps": fetch_gaps,
    }


# --------------------------------------------------------------------------- reconciliation reads


def new_budget(per_call: float, total: float, clock=time.monotonic) -> _Budget:
    """A shared time budget for a run of sequential reads (used by reconciliation)."""
    return _Budget(per_call, total, clock)


def fetch_purchase_order(client, po_id: str, tenant_id: str, correlation_id, budget: _Budget):
    """One PO as the ERP holds it now. Raises `ErpNotFound` when the ERP has no such PO."""
    return _get(client, f"/erp/purchase-orders/{po_id}", tenant_id, correlation_id, budget)


def fetch_purchase_orders_of_supplier(
    client, supplier_id: str, tenant_id: str, correlation_id, budget: _Budget
) -> list[dict]:
    """All POs (any status) of one supplier, for finding the PO a split created."""
    try:
        body = _get(
            client,
            "/erp/purchase-orders",
            tenant_id,
            correlation_id,
            budget,
            {"supplier_id": supplier_id},
        )
    except ErpNotFound:
        return []
    return impact.rows(body)


# --------------------------------------------------------------------------- health


def _django_health(clock) -> dict:
    """The built-in ERP is up when its tables answer."""
    from django.db import DatabaseError

    from apps.core.models import PurchaseOrder

    body = {
        "erp_type": "django",
        "display_name": display_name(),
        "status": "down",
        "last_sync_at": None,
        "last_error": None,
        "latency_ms": None,
    }
    started = clock()
    try:
        PurchaseOrder.objects.values_list("pk", flat=True)[:1].exists()
    except DatabaseError:
        body["last_error"] = "ERP database is not reachable"
        return body
    body["latency_ms"] = round((clock() - started) * 1000)
    body["last_sync_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
    body["status"] = "degraded" if body["latency_ms"] > DEGRADED_LATENCY_MS else "connected"
    if body["status"] == "degraded":
        body["last_error"] = "ERP answered slowly"
    return body


def erp_health(*, client=None, clock=time.monotonic) -> dict:
    """Probe ERP `/health`. Returns the erp-status body; never raises, never includes secrets.

    connected = 200 and fast; degraded = 200 but slow, or the ERP says it is in a chaos/degraded
    mode; down = unreachable, timeout or a non-200 answer.
    """
    if client is None and provider() == "django":
        return _django_health(clock)
    timeout = min(settings.ERP_TIMEOUT_SECONDS, HEALTH_TIMEOUT_SECONDS)
    own = client is None
    if own:
        client = make_http_client(settings.ERP_BASE_URL, settings.ERP_API_KEY, timeout)
    body = {
        "erp_type": provider(),
        "display_name": display_name(),
        "status": "down",
        "last_sync_at": None,
        "last_error": None,
        "latency_ms": None,
    }
    started = clock()
    try:
        resp = client.get("/health", timeout=timeout)
        latency = round((clock() - started) * 1000)
        if resp.status_code != 200:
            body["last_error"] = f"ERP health check answered {resp.status_code}"
            return body
        try:
            data = resp.json()
        except ValueError:
            data = {}
        body["latency_ms"] = latency
        body["last_sync_at"] = datetime.now(UTC).isoformat().replace("+00:00", "Z")
        chaos = (data or {}).get("chaos")
        if chaos not in (None, "", "none", "off", "normal") or latency > DEGRADED_LATENCY_MS:
            body["status"] = "degraded"
            body["last_error"] = (
                "ERP is in a degraded mode"
                if chaos not in (None, "", "none", "off", "normal")
                else "ERP answered slowly"
            )
        else:
            body["status"] = "connected"
    except httpx.TimeoutException:
        body["last_error"] = "ERP health check timed out"
    except httpx.HTTPError:
        body["last_error"] = "ERP is not reachable"
    finally:
        if own:
            client.close()
    return body
