"""Single ERP adapter (S-06 b): the only module in the backend that talks to the ERP.

what-if reads (`fetch_snapshot`) and the ERP health probe (`erp_health`, used by
GET /integrations/erp-status) both go through here, so a later switch from the mock ERP to
Boomi is a change in this file only.
Read-only. The API key is sent as X-Api-Key and is never logged, returned or put in an error text.
"""

from __future__ import annotations

import logging
import time
from datetime import UTC, datetime

import httpx
from django.conf import settings

from apps.intelligence import impact

logger = logging.getLogger(__name__)

ERP_TYPE = "mock"
DISPLAY_NAME = "Mock ERP"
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


def make_http_client(base_url: str, api_key: str, timeout: float) -> httpx.Client:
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
    return _get(
        client, f"/erp/purchase-orders/{po_id}", tenant_id, correlation_id, budget
    )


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


def erp_health(*, client=None, clock=time.monotonic) -> dict:
    """Probe ERP `/health`. Returns the erp-status body; never raises, never includes secrets.

    connected = 200 and fast; degraded = 200 but slow, or the ERP says it is in a chaos/degraded
    mode; down = unreachable, timeout or a non-200 answer.
    """
    timeout = min(settings.ERP_TIMEOUT_SECONDS, HEALTH_TIMEOUT_SECONDS)
    own = client is None
    if own:
        client = make_http_client(settings.ERP_BASE_URL, settings.ERP_API_KEY, timeout)
    body = {
        "erp_type": ERP_TYPE,
        "display_name": DISPLAY_NAME,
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
                "ERP is in a degraded mode" if chaos not in (None, "", "none", "off", "normal")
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
