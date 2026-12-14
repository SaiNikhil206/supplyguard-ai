"""Scorecards derived from real data (N-17), not stored.

- on_time_pct: share of the month's purchase orders (by expected_date) that are not late. A PO is
  late when it is still OPEN past its expected date, or a shipment's ETA is after the expected
  date. A month with no POs falls back to the supplier's ERP `on_time_delivery_pct`.
- quality_pct: the ERP `quality_score` (0-5) as a percentage, minus 2 points per risk case the
  supplier had that month.
- cost_variance_pct: the ERP read model keeps no quoted-vs-paid prices, so this is 0.0.
- responsiveness_hours: average hours from a risk case being raised to its first approval
  decision, over the month's cases; 24.0 when the month has no decided case.
"""

from collections import defaultdict
from datetime import date

from apps.core.models import Approval, PurchaseOrder, RiskCase, Shipment

from .rules import grade_for

MONTHS = 6
DEFAULT_RESPONSIVENESS_HOURS = 24.0


def _month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def _last_months(today: date) -> list[str]:
    y, m = today.year, today.month
    keys = []
    for _ in range(MONTHS):
        keys.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            y, m = y - 1, 12
    return keys[::-1]


def load_inputs(tenant, supplier_ids=None) -> dict:
    """Bulk-load POs, shipments, risk cases and first approvals, grouped by supplier pk."""
    pos = PurchaseOrder.objects.filter(tenant=tenant).exclude(status="CANCELLED")
    cases = RiskCase.objects.filter(tenant=tenant, supplier__isnull=False)
    if supplier_ids is not None:
        pos = pos.filter(supplier_id__in=supplier_ids)
        cases = cases.filter(supplier_id__in=supplier_ids)
    late_eta = {
        s.po_id
        for s in Shipment.objects.filter(tenant=tenant, po__in=pos).exclude(status="CANCELLED")
        if s.eta > s.po.expected_date
    }
    first_approval = {}
    for a in Approval.objects.filter(tenant=tenant, risk_case__in=cases).order_by("decided_at"):
        first_approval.setdefault(a.risk_case_id, a.decided_at)
    by_po, by_case = defaultdict(list), defaultdict(list)
    for po in pos:
        by_po[po.supplier_id].append(po)
    for case in cases:
        by_case[case.supplier_id].append(case)
    return {"pos": by_po, "cases": by_case, "late_eta": late_eta, "approved": first_approval}


def build_scorecard(supplier, inputs: dict, today: date) -> dict:
    months = _last_months(today)
    pos_by_month, cases_by_month = defaultdict(list), defaultdict(list)
    for po in inputs["pos"].get(supplier.pk, []):
        pos_by_month[_month_key(po.expected_date)].append(po)
    for case in inputs["cases"].get(supplier.pk, []):
        cases_by_month[_month_key(case.created_at)].append(case)

    base_quality = float(supplier.quality_score) / 5 * 100
    trend = []
    for month in months:
        pos = pos_by_month.get(month, [])
        if pos:
            late = sum(
                1
                for po in pos
                if po.pk in inputs["late_eta"] or (po.status == "OPEN" and po.expected_date < today)
            )
            on_time = 100 * (len(pos) - late) / len(pos)
        else:
            on_time = float(supplier.on_time_delivery_pct)
        cases = cases_by_month.get(month, [])
        quality = max(0.0, min(100.0, base_quality - 2 * len(cases)))
        waits = [
            (inputs["approved"][c.pk] - c.created_at).total_seconds() / 3600
            for c in cases
            if c.pk in inputs["approved"]
        ]
        resp = sum(waits) / len(waits) if waits else DEFAULT_RESPONSIVENESS_HOURS
        trend.append(
            {
                "month": month,
                "on_time_pct": round(on_time, 1),
                "quality_pct": round(quality, 1),
                "cost_variance_pct": 0.0,
                "responsiveness_hours": round(max(0.0, resp), 1),
            }
        )
    last = trend[-1]
    overall = round(
        last["on_time_pct"] * 0.4
        + last["quality_pct"] * 0.35
        + (100 - abs(last["cost_variance_pct"]) * 4) * 0.15
        + max(0.0, 100 - last["responsiveness_hours"]) * 0.1
    )
    return {
        "supplier_id": supplier.erp_id,
        "supplier_name": supplier.name,
        "grade": grade_for(overall),
        "overall_score": overall,
        "on_time_pct": last["on_time_pct"],
        "quality_ppm": round((100 - last["quality_pct"]) * 10_000),
        "quality_acceptance_pct": last["quality_pct"],
        "cost_variance_pct": last["cost_variance_pct"],
        "responsiveness_hours": last["responsiveness_hours"],
        "trend": trend,
    }
