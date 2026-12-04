"""Impact chain builder (R-23, FR-03). Computed on read from rows already loaded; nothing stored.

Sources: the case, its event and supplier, `AffectedPO` rows, and
`RiskCase.impact["inventory_coverage"]` for locations. Missing data is stated per node
(`missing`), never invented.
"""

from decimal import Decimal

from django.utils import timezone

from .serializers import money

CUSTOMER_ORDER_REASON = "no customer-order data in the ERP model"
_SEVERITY = {"SHORTAGE": 3, "AT_RISK": 2, "UNKNOWN": 1, "OK": 0}
ZERO = Decimal("0")


def _worst(statuses):
    return max(statuses, key=_SEVERITY.__getitem__, default="UNKNOWN")


def _row_status(row):
    if row.shortage:
        return "SHORTAGE"
    if row.inventory_coverage_days is None:
        return "UNKNOWN"
    return "OK" if row.inventory_coverage_days >= row.estimated_delay_days else "AT_RISK"


def _node(id_, level, label, parents, exposure, status, missing=(), meta=None):
    return {
        "id": id_,
        "level": level,
        "label": label,
        "link_id": id_,  # the ERP id (or event id) the UI links to
        "parent_ids": list(parents),
        "exposure": exposure,
        "status": status,
        "missing": list(missing),
        "meta": meta or {},
    }


def _summary_meta(rows):
    covs = [r.inventory_coverage_days for r in rows if r.inventory_coverage_days is not None]
    return {
        "due_date": min(r.due_date for r in rows).isoformat(),
        "estimated_delay_days": str(max(r.estimated_delay_days for r in rows)),
        "inventory_coverage_days": str(min(covs)) if covs else None,
    }


def _exposure(rows, currency):
    """Sum in the case currency; null when a row is in another currency (never mixed)."""
    if any(r.currency != currency for r in rows):
        return None, ["exposure (mixed currency)"]
    return money(sum((r.exposure_amount for r in rows), ZERO), currency), []


def _level(level, nodes, available=True, reason=None):
    return {"level": level, "available": available, "unavailable_reason": reason, "nodes": nodes}


def build_impact_chain(case):
    cur = case.currency
    rows = list(case.affected_pos.all())
    event, supplier = case.event, case.supplier
    sup_ids = [event.event_id] if supplier is None else [supplier.erp_id]
    total = money(case.exposure_amount, cur)

    by_po, by_item = {}, {}
    for r in rows:
        by_po.setdefault(r.po_id, []).append(r)
        by_item.setdefault(r.item_id, []).append(r)

    po_nodes = []
    for po_id, rs in sorted(by_po.items()):
        exp, missing = _exposure(rs, cur)
        status = _worst([_row_status(r) for r in rs])
        po_nodes.append(
            _node(po_id, "PURCHASE_ORDER", po_id, sup_ids, exp, status, missing, _summary_meta(rs))
        )

    item_nodes = []
    for item_id, rs in sorted(by_item.items()):
        exp, missing = _exposure(rs, cur)
        name = next((r.item_name for r in rs if r.item_name), "")
        if not name:
            missing = [*missing, "item_name"]
        meta = {**_summary_meta(rs), "affected_qty": sum(r.affected_qty for r in rs)}
        status = _worst([_row_status(r) for r in rs])
        parents = sorted({r.po_id for r in rs})
        item_nodes.append(
            _node(item_id, "ITEM", name or item_id, parents, exp, status, missing, meta)
        )

    # EVENT / SUPPLIER roll up their descendants (the PO level): worst status, summed exposure.
    desc_status = _worst([n["status"] for n in po_nodes])
    if po_nodes and all(n["exposure"] is not None for n in po_nodes):
        desc_exp = money(sum((Decimal(n["exposure"]["amount"]) for n in po_nodes), ZERO), cur)
        desc_missing = []
    else:
        desc_exp = None
        desc_missing = ["exposure (descendant data missing)"]

    levels = [
        _level(
            "EVENT",
            [
                _node(
                    event.event_id,
                    "EVENT",
                    case.title or event.event_type,
                    [],
                    desc_exp,
                    desc_status,
                    desc_missing,
                    {"event_type": event.event_type, "severity": event.severity},
                )
            ],
        )
    ]
    if supplier is None:
        levels.append(_level("SUPPLIER", [], False, "case has no matched supplier"))
    else:
        levels.append(
            _level(
                "SUPPLIER",
                [
                    _node(
                        supplier.erp_id,
                        "SUPPLIER",
                        supplier.name,
                        [event.event_id],
                        desc_exp,
                        desc_status,
                        desc_missing,
                        {"country": supplier.country or None},
                    )
                ],
            )
        )

    reason = None if rows else "no affected purchase orders on this case"
    levels.append(_level("PURCHASE_ORDER", po_nodes, bool(rows), reason))
    levels.append(_level("ITEM", item_nodes, bool(rows), reason))

    # One node per location holding an affected item. The engine does not split an item's
    # exposure across locations, so location exposure is null (not apportioned).
    loc_items, loc_cov = {}, {}
    for c in (case.impact or {}).get("inventory_coverage") or []:
        if c.get("item_id") in by_item and c.get("location_id"):
            loc_items.setdefault(c["location_id"], set()).add(c["item_id"])
            loc_cov.setdefault(c["location_id"], []).append(c)
    loc_nodes = []
    for loc, cov in sorted(loc_cov.items()):
        avail = sum(c.get("available_qty") or 0 for c in cov)
        days = [c["coverage_days"] for c in cov if c.get("coverage_days") is not None]
        status = "UNKNOWN" if not days else ("SHORTAGE" if avail <= 0 else "OK")
        missing = ["exposure (not apportioned by location)"]
        if not days:
            missing.append("coverage_days (no demand data)")
        meta = {"available_qty": avail, "inventory_coverage_days": str(max(days)) if days else None}
        loc_nodes.append(
            _node(loc, "LOCATION", loc, sorted(loc_items[loc]), None, status, missing, meta)
        )
    levels.append(
        _level(
            "LOCATION",
            loc_nodes,
            bool(loc_nodes),
            None if loc_nodes else "no inventory-by-location data on this case",
        )
    )
    levels.append(_level("CUSTOMER_ORDER", [], False, CUSTOMER_ORDER_REASON))

    node_sum = sum((r.exposure_amount for r in rows if r.currency == cur), ZERO)
    gap = case.exposure_amount - node_sum
    return {
        "case_id": case.id,
        "generated_at": timezone.now(),
        "total_exposure": total,
        "exposure_check": {
            "matches": gap == ZERO,
            "node_sum": money(node_sum, cur),
            "gap": money(gap, cur),
        },
        "levels": levels,
    }
