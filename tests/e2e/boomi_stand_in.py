"""Python stand-in for the Boomi process SG_Disruption_Correlate (N-08 BUILD_SPEC sections 3, 4, 6).

It does what the Boomi shapes do, step by step, against the real mock ERP app and a Django
API client, so the contract can be proven without a Boomi runtime:

  event -> validate -> SG_Sub_Get_Supplier -> SG_Sub_Get_Open_POs_By_Supplier
        -> one SG_Sub_Get_Inventory + SG_Sub_Get_Alternate_Suppliers request per distinct item
        -> assemble snapshot (spec 4.3) -> POST /internal/risk-cases (spec 4.5 outcomes)

ETL view: four extracts, one transform (the snapshot), one load (the POST).
No secrets: the Django client carries a test key created by the test itself.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass, field
from datetime import UTC, datetime

ITEM_CAP = 25
WRAPPER_KEY = {
    "supplier": "supplier",
    "purchase_orders": "purchase_orders",
    "inventory": "inventory",
    "alternates": "alternate_suppliers",
}


class CorrelationError(Exception):
    """Spec section 6 paths A/B/E3: carries path, error class, code and the cid."""

    def __init__(self, path: str, err_class: str, code: str, cid: str, message: str = ""):
        super().__init__(f"{path} {err_class} {code} cid={cid} {message}".strip())
        self.path, self.err_class, self.code, self.cid = path, err_class, code, cid


@dataclass
class Outcome:
    outcome: str  # CASE_CREATED | CASE_EXISTS | NO_IMPACT | FLAGGED | EVENT_FLAGGED
    http: int
    body: dict
    snapshot: dict
    risk_case_id: str | None
    calls: list = field(default_factory=list)  # (kind, supplier_id or item_id), in order
    seconds: float = 0.0


def erp_sub_process(erp, kind: str, doc: dict) -> dict:
    """One SG_Sub_Get_* call: request document in, return document out (spec section 1).

    Success -> {"correlation_id", <wrapper key>: <ERP page as is>}; failure -> {"error": {...}}
    (a document, never an exception), like the Data Passthrough sub-processes.
    """
    if not re.fullmatch(r"TEN-[A-Z0-9]+", doc.get("tenant_id") or ""):  # the sub's Tenant valid?
        return {"error": {"code": "VALIDATION_ERROR", "correlation_id": doc["correlation_id"],
                          "message": "tenant_id is required and must match TEN-[A-Z0-9]+",
                          "details": {"field": "tenant_id"}}}
    headers = {"X-Tenant-ID": doc["tenant_id"], "X-Correlation-ID": doc["correlation_id"]}
    if kind == "supplier":
        r = erp.get(f"/erp/suppliers/{doc['supplier_id']}", headers=headers)
    elif kind == "purchase_orders":
        r = erp.get("/erp/purchase-orders", headers=headers,
                    params={"status": "OPEN", "supplier_id": doc["supplier_id"]})
    elif kind == "inventory":
        r = erp.get("/erp/inventory", headers=headers, params={"item_id": doc["item_id"]})
    else:
        r = erp.get("/erp/alternate-suppliers", headers=headers,
                    params={"qualified": "true", "item_id": doc["item_id"]})
    body = r.json()
    if r.status_code != 200:  # "ERP status 200?" false branch: ERP error body passed through
        return body if "error" in body else {
            "error": {"code": "DOWNSTREAM_ERROR", "message": "", "correlation_id": doc["correlation_id"]}}
    return {"correlation_id": doc["correlation_id"], WRAPPER_KEY[kind]: body}


def _err_class(code: str) -> str:
    return {"VALIDATION_ERROR": "VALIDATION", "DOWNSTREAM_ERROR": "DOWNSTREAM",
            "DOWNSTREAM_TIMEOUT": "TRANSIENT"}.get(code, "DOWNSTREAM")


def _check_event(event: dict, cid: str) -> None:  # shape 4: Event valid?
    for name, pattern in (("event_id", r"EVT-[0-9]+"), ("tenant_id", r"TEN-[A-Z0-9]+"),
                          ("supplier_id", r"SUP-[0-9]+")):
        if not re.fullmatch(pattern, str(event.get(name) or "")):
            raise CorrelationError("E3", "VALIDATION", "VALIDATION_ERROR", cid, name)


def run_correlation(event: dict, erp, django) -> Outcome:
    t0 = time.perf_counter()
    cid = event.get("correlation_id") or "no-cid"
    calls: list = []
    _check_event(event, cid)
    tenant, supplier_id = event["tenant_id"], event["supplier_id"]

    def read(kind, **extra):
        calls.append((kind, extra.get("item_id") or extra.get("supplier_id")))
        return erp_sub_process(erp, kind, {"correlation_id": cid, "tenant_id": tenant, **extra})

    def fail_on_error(documents):  # "Has error key?" -> path A
        for d in documents:
            if "error" in d:
                raise CorrelationError("A", _err_class(d["error"]["code"]), d["error"]["code"], cid)

    supplier_doc = read("supplier", supplier_id=supplier_id)
    supplier, pos, inventory, alternates = None, [], [], []
    if supplier_doc.get("error", {}).get("code") == "NOT_FOUND":
        pass  # supplier-missing branch: supplier null, no PO read, Django flags the event
    else:
        fail_on_error([supplier_doc])
        supplier = supplier_doc["supplier"]
        po_doc = read("purchase_orders", supplier_id=supplier_id)
        fail_on_error([po_doc])
        pos = po_doc["purchase_orders"]["results"]
        if pos:  # count = 0 goes straight to Django (NO_IMPACT)
            items = sorted({ln["item_id"] for p in pos for ln in p["lines"]})  # shape 15
            if len(items) > ITEM_CAP:
                raise CorrelationError("A", "VALIDATION", "TOO_MANY_ITEMS", cid)
            inv_docs = [read("inventory", item_id=i) for i in items]  # path 1
            fail_on_error(inv_docs)
            inventory = [row for d in inv_docs for row in d["inventory"]["results"]]
            alt_docs = [read("alternates", item_id=i) for i in items]  # path 2
            fail_on_error(alt_docs)
            alternates = [row for d in alt_docs for row in d["alternate_suppliers"]["results"]]

    snapshot = {  # shape 18: allowed keys only (spec 4.2); shipments / supplier_history omitted
        "captured_at": datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "supplier": supplier,
        "purchase_orders": pos,
        "inventory": inventory,
        "alternate_suppliers": alternates,
    }
    r = django.post("/api/v1/internal/risk-cases",
                    {"event_id": event["event_id"], "snapshot": snapshot}, format="json",
                    HTTP_X_CORRELATION_ID=cid)
    body = r.json()
    outcome = _map_django(r.status_code, body, cid)
    return Outcome(outcome, r.status_code, body, snapshot, body.get("risk_case_id"), calls,
                   time.perf_counter() - t0)


def _map_django(status: int, body: dict, cid: str) -> str:  # table 4.5
    if status == 201:
        return "CASE_CREATED"
    if status == 200:
        if body.get("no_impact"):
            return "NO_IMPACT"
        if body.get("flagged"):
            return "FLAGGED"
        return "CASE_EXISTS"
    if status == 409:
        return "EVENT_FLAGGED"  # final, not an alert
    cls = {400: "VALIDATION", 401: "AUTH", 403: "AUTH", 404: "NOT_FOUND"}.get(status, "DOWNSTREAM")
    code = (body.get("error") or {}).get("code", "UNKNOWN")
    raise CorrelationError("B", cls, code, cid, f"http={status}")
