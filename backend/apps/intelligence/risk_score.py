"""Deterministic supplier risk score (FR-04, N-18): same data, weights, formula, same score.

Computed on read from the Django read model, never stored and never by an LLM. Factor formulas
and the response shape follow the frontend mock (`mocks/handlers/riskScore.ts`) and contract
changes B / C. Inputs with no data source are reported as missing (never invented):

- DELIVERY_PERFORMANCE: `on_time_delivery_pct` (supplier), `avg_delay_days` (mean days a
  shipment's ETA is after its PO's expected date; missing without shipments).
- DISRUPTION_HISTORY: `disruptions_12m` (risk cases in the last 365 days), `max_severity_12m`.
- SINGLE_SOURCE: `single_source_items` / `total_items` over the supplier's OPEN PO lines; an item
  is single-source when no alternate supplier for it appears in the newest risk-case snapshot
  that carried alternate data (no such snapshot = no data).
- GEOGRAPHY: `country_risk_index` (static table below); `port_dependency_pct` has no source.
- QUALITY: `quality_pass_pct` (ERP quality_score 0-5 as a percentage); `defect_ppm` has no source.

Weights come from `Tenant.settings["risk_score"]["weights"]` (five keys summing to 100) and
`["evidence_coverage_threshold"]` when present and valid, else the defaults below. Bands use the
tenant `risk_thresholds` (medium / high / critical), else the impact-engine defaults.
History re-computes the score as of weekly points (cases and POs created by then).
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

from apps.core.models import PurchaseOrder, RiskCase, Shipment

from . import impact

FACTOR_KEYS = (
    "DELIVERY_PERFORMANCE",
    "DISRUPTION_HISTORY",
    "SINGLE_SOURCE",
    "GEOGRAPHY",
    "QUALITY",
)
DEFAULT_WEIGHTS = {
    "DELIVERY_PERFORMANCE": 30,
    "DISRUPTION_HISTORY": 20,
    "SINGLE_SOURCE": 20,
    "GEOGRAPHY": 15,
    "QUALITY": 15,
}
DEFAULT_COVERAGE_THRESHOLD = 60
FORMULA_VERSION = "rs-1"
HISTORY_WEEKS = 12
RISING_DELTA = 15

REQUIRED = {
    "DELIVERY_PERFORMANCE": ["on_time_delivery_pct", "avg_delay_days"],
    "DISRUPTION_HISTORY": ["disruptions_12m", "max_severity_12m"],
    "SINGLE_SOURCE": ["single_source_items", "total_items"],
    "GEOGRAPHY": ["country_risk_index", "port_dependency_pct"],
    "QUALITY": ["quality_pass_pct", "defect_ppm"],
}
COUNTRY_RISK = {
    "IN": 35, "CN": 55, "DE": 12, "TW": 60, "VN": 45, "NG": 72, "JP": 15, "MX": 40, "BD": 58,
}
SEVERITY_PTS = {"LOW": 20, "MEDIUM": 45, "HIGH": 75, "CRITICAL": 95}


def _clamp(n: float) -> int:
    return max(0, min(100, round(n)))


def _num(v) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def tenant_config(tenant) -> dict:
    """Weights, coverage threshold and band cuts for the tenant (defaults when absent/invalid)."""
    settings = tenant.settings if isinstance(tenant.settings, dict) else {}
    cfg = settings.get("risk_score")
    cfg = cfg if isinstance(cfg, dict) else {}
    weights = dict(DEFAULT_WEIGHTS)
    raw = cfg.get("weights")
    if isinstance(raw, dict) and set(raw) == set(FACTOR_KEYS):
        nums = {k: _num(v) for k, v in raw.items()}
        in_range = all(v is not None and 0 <= v <= 100 for v in nums.values())
        if in_range and sum(nums.values()) == 100:
            weights = nums
    threshold = _num(cfg.get("evidence_coverage_threshold"))
    if threshold is None or not 0 <= threshold <= 100:
        threshold = DEFAULT_COVERAGE_THRESHOLD
    d = impact.TenantThresholds()
    rt = settings.get("risk_thresholds")
    rt = rt if isinstance(rt, dict) else {}
    cuts = {
        "medium": _num(rt.get("medium")) or d.medium,
        "high": _num(rt.get("high")) or d.high,
        "critical": _num(rt.get("critical")) or d.critical,
    }
    if not cuts["medium"] <= cuts["high"] <= cuts["critical"]:
        cuts = {"medium": d.medium, "high": d.high, "critical": d.critical}
    return {"weights": weights, "threshold": threshold, "cuts": cuts}


def band_for(score: int, cuts: dict) -> str:
    if score >= cuts["critical"]:
        return "CRITICAL"
    if score >= cuts["high"]:
        return "HIGH"
    if score >= cuts["medium"]:
        return "MEDIUM"
    return "LOW"


def load_inputs(tenant, supplier) -> dict:
    """Everything the score needs for one supplier, read once (history re-uses it)."""
    cases = list(
        RiskCase.objects.filter(tenant=tenant, supplier=supplier).only(
            "created_at", "risk_level", "snapshot"
        )
    )
    pos = list(
        PurchaseOrder.objects.filter(tenant=tenant, supplier=supplier)
        .exclude(status="CANCELLED")
        .prefetch_related("lines")
    )
    shipments = list(
        Shipment.objects.filter(tenant=tenant, po__in=[p.pk for p in pos])
        .exclude(status="CANCELLED")
        .select_related("po")
    )
    return {"cases": cases, "pos": pos, "shipments": shipments}


def _alternate_items(cases, as_of) -> set[str] | None:
    """Items with at least one alternate supplier in the newest snapshot that has that data."""
    for case in sorted(cases, key=lambda c: c.created_at, reverse=True):
        if case.created_at > as_of or not isinstance(case.snapshot, dict):
            continue
        if "alternate_suppliers" in case.snapshot:
            return {
                a.get("item_id")
                for a in impact.rows(case.snapshot.get("alternate_suppliers"))
                if a.get("item_id")
            }
    return None


def _inputs_at(supplier, data: dict, as_of: datetime) -> tuple[dict, list[dict]]:
    """Raw numeric inputs (missing ones absent) and the single-source item list."""
    out: dict[str, float] = {"on_time_delivery_pct": float(supplier.on_time_delivery_pct)}
    out["quality_pass_pct"] = float(supplier.quality_score) / 5 * 100
    if COUNTRY_RISK.get((supplier.country or "").upper()) is not None:
        out["country_risk_index"] = COUNTRY_RISK[supplier.country.upper()]

    since = as_of - timedelta(days=365)
    recent = [c for c in data["cases"] if since <= c.created_at <= as_of]
    out["disruptions_12m"] = len(recent)
    out["max_severity_12m"] = max(
        (SEVERITY_PTS.get(c.risk_level, 0) for c in recent), default=0
    )

    today = as_of.date()
    delays = [
        max(0, (s.eta - s.po.expected_date).days)
        for s in data["shipments"]
        if s.po.order_date <= today
    ]
    if delays:
        out["avg_delay_days"] = sum(delays) / len(delays)

    singles: list[dict] = []
    alternates = _alternate_items(data["cases"], as_of)
    if alternates is not None:
        items: dict[str, str] = {}
        for po in data["pos"]:
            if po.status == "OPEN" and po.order_date <= today:
                for line in po.lines.all():
                    items.setdefault(line.item_id, line.item_name or line.item_id)
        if items:
            out["total_items"] = len(items)
            singles = [
                {"item_id": i, "item_name": n, "alternate_count": 0}
                for i, n in sorted(items.items())
                if i not in alternates
            ]
            out["single_source_items"] = len(singles)
    return out, singles


def _factor_value(key: str, i: dict, has) -> float | None:
    if all(not has(n) for n in REQUIRED[key]):
        return None
    if key == "DELIVERY_PERFORMANCE":
        if has("on_time_delivery_pct"):
            return (100 - i["on_time_delivery_pct"]) * 3 + (
                i["avg_delay_days"] * 2 if has("avg_delay_days") else 0
            )
        return i["avg_delay_days"] * 8
    if key == "DISRUPTION_HISTORY":
        return (i["disruptions_12m"] * 12 if has("disruptions_12m") else 0) + (
            i["max_severity_12m"] * 0.4 if has("max_severity_12m") else 20
        )
    if key == "SINGLE_SOURCE":
        if has("single_source_items") and has("total_items") and i["total_items"]:
            return i["single_source_items"] / i["total_items"] * 160
        return None
    if key == "GEOGRAPHY":
        return (i["country_risk_index"] if has("country_risk_index") else 50) * 0.8 + (
            i["port_dependency_pct"] * 0.2 if has("port_dependency_pct") else 10
        )
    return (100 - i["quality_pass_pct"]) * 5 if has("quality_pass_pct") else 0


def compute(supplier, data: dict, cfg: dict, as_of: datetime) -> dict:
    """The full `SupplierRiskScore` body (without `delta_30d` / `rising`) as of `as_of`."""
    inputs, singles = _inputs_at(supplier, data, as_of)
    has = inputs.__contains__
    weights = cfg["weights"]
    base = []
    for key in FACTOR_KEYS:
        req = REQUIRED[key]
        miss = [n for n in req if not has(n)]
        value = _factor_value(key, inputs, has)
        base.append(
            {
                "key": key,
                "value": None if value is None else _clamp(value),
                "weight": weights[key],
                "inputs": {n: (round(inputs[n], 2) if has(n) else None) for n in req},
                "evidence_coverage_pct": round((len(req) - len(miss)) / len(req) * 100),
                "missing_inputs": miss,
            }
        )
    live = sum(f["weight"] for f in base if f["value"] is not None)  # renormalise over the rest
    factors = [
        {
            **f,
            "contribution": 0
            if f["value"] is None or live == 0
            else round(f["value"] * f["weight"] / live, 1),
        }
        for f in base
    ]
    coverage = round(sum(f["evidence_coverage_pct"] * f["weight"] / 100 for f in factors))
    score = _clamp(sum(f["contribution"] for f in factors))
    insufficient = coverage < cfg["threshold"]
    hidden = live == 0 or insufficient
    return {
        "score": None if hidden else score,
        "band": None if hidden else band_for(score, cfg["cuts"]),
        "computed_at": as_of.isoformat().replace("+00:00", "Z"),
        "factors": factors,
        "missing_factors": [f["key"] for f in factors if f["value"] is None],
        "evidence_coverage_pct": coverage,
        "missing_inputs": sorted({n for f in factors for n in f["missing_inputs"]}),
        "formula_version": FORMULA_VERSION,
        "insufficient_evidence": insufficient,
        "single_source_items": singles,
    }


def current(supplier, data: dict, cfg: dict, now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC).replace(microsecond=0)
    body = compute(supplier, data, cfg, now)
    before = compute(supplier, data, cfg, now - timedelta(days=30))
    delta = None
    if body["score"] is not None and before["score"] is not None:
        delta = body["score"] - before["score"]
    crossed = (
        body["band"] in ("HIGH", "CRITICAL")
        and before["band"] is not None
        and before["band"] not in ("HIGH", "CRITICAL")
    )
    return {
        "supplier_id": supplier.erp_id,
        **body,
        "delta_30d": delta,
        "rising": (delta is not None and delta >= RISING_DELTA) or crossed,
    }


def history(supplier, data: dict, cfg: dict, now: datetime | None = None) -> list[dict]:
    """Weekly re-computations, newest first (`computed_at`, `score`, `band`, `factors`)."""
    now = now or datetime.now(UTC).replace(microsecond=0)
    rows = []
    for n in range(HISTORY_WEEKS):
        body = compute(supplier, data, cfg, now - timedelta(days=7 * n))
        rows.append({k: body[k] for k in ("computed_at", "score", "band", "factors")})
    return rows
