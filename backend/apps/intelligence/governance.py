"""N-16 AI governance: budget check, capability state, limits, usage totals, billing estimate.

Usage is read from `core.AgentRun` (tokens, cost, latency written per call). Capability state and
limits are per tenant (`AiCapabilityState`, `AiLimits`). The orchestrator calls `check()` before
every agent call and again after it records usage: a hard-stop limit that is reached sets the
capability to `blocked` until an ADMIN approves it (`resume`). Every state change is audited.
"""

import logging
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone

from apps.audit import record
from apps.audit.models import AuditEvent
from apps.core.models import AgentRun, RiskCase

from .models import (
    AGENT_BY_CAPABILITY,
    CAPABILITIES,
    CAPABILITY_LABEL,
    AiCapabilityState,
    AiLimits,
)

logger = logging.getLogger(__name__)

CAP_KEYS = ("daily_token_cap", "monthly_token_cap", "monthly_cost_cap_inr")
ENFORCEMENTS = ("hard_stop", "alert_only")
MAX_RANGE_DAYS = 366
SYSTEM = "SYSTEM"
REFUSED_ACTION = "analysis.refused"
# Billing estimate (no payments in December, FR-20): a tenant may override via settings["billing"].
DEFAULT_PLAN = {
    "name": "Growth",
    "monthly_fee_inr": 24_999,
    "included_credits": 15_000,
    "overage_rate_inr_per_credit": 2.5,
}


class CapabilityConflict(Exception):
    """A blocked capability can only be approved and resumed, not paused."""


class UnknownCapability(Exception):
    pass


class LimitsInvalid(Exception):
    def __init__(self, details: dict):
        super().__init__("Invalid limits.")
        self.details = details


@dataclass(frozen=True)
class Decision:
    allowed: bool
    state: str
    reason: dict | None = None


# ----------------------------------------------------------------------------- time helpers
def _day_start(now: datetime) -> datetime:
    return now.astimezone(UTC).replace(hour=0, minute=0, second=0, microsecond=0)


def _month_start(now: datetime) -> datetime:
    return _day_start(now).replace(day=1)


def _next_month(start: datetime) -> datetime:
    return (start.replace(day=28) + timedelta(days=4)).replace(day=1)


def _num(value):
    """Decimal / int -> JSON number (int when whole)."""
    if value is None:
        return None
    value = Decimal(value)
    return int(value) if value == value.to_integral_value() else float(value)


# ----------------------------------------------------------------------------- limits
def get_limits(tenant) -> AiLimits:
    limits, _ = AiLimits.objects.get_or_create(tenant=tenant)
    return limits


def effective_caps(limits: AiLimits, capability: str) -> dict:
    override = (limits.overrides or {}).get(capability) or {}
    return {
        key: override[key] if override.get(key) is not None else getattr(limits, key)
        for key in CAP_KEYS
    }


def consumption(tenant, capability: str, now: datetime | None = None) -> dict:
    """Today's tokens and this month's tokens and cost (UTC) of one capability."""
    now = now or timezone.now()
    agent = AGENT_BY_CAPABILITY.get(capability)
    if agent is None:  # what-if / evidence check run no agent today
        return {"daily_tokens": 0, "monthly_tokens": 0, "monthly_cost_inr": 0}
    tokens = F("tokens_in") + F("tokens_out")
    row = AgentRun.objects.filter(
        tenant=tenant, agent=agent, created_at__gte=_month_start(now)
    ).aggregate(
        daily=Sum(tokens, filter=Q(created_at__gte=_day_start(now))),
        monthly=Sum(tokens),
        cost=Sum("cost"),
    )
    return {
        "daily_tokens": row["daily"] or 0,
        "monthly_tokens": row["monthly"] or 0,
        "monthly_cost_inr": _num(row["cost"] or 0),
    }


_USED_KEY = {
    "daily_token_cap": "daily_tokens",
    "monthly_token_cap": "monthly_tokens",
    "monthly_cost_cap_inr": "monthly_cost_inr",
}


def _pct(used, cap) -> float:
    return float(Decimal(str(used)) / Decimal(str(cap)) * 100) if cap and cap > 0 else 0.0


def limits_snapshot(tenant) -> dict:
    limits = get_limits(tenant)
    now = timezone.now()
    return {
        "defaults": {
            "daily_token_cap": limits.daily_token_cap,
            "monthly_token_cap": limits.monthly_token_cap,
            "monthly_cost_cap_inr": _num(limits.monthly_cost_cap_inr),
            "alert_threshold_pct": limits.alert_threshold_pct,
            "stop_threshold_pct": limits.stop_threshold_pct,
            "enforcement": limits.enforcement,
        },
        "overrides": limits.overrides or {},
        "current": {c: consumption(tenant, c, now) for c in CAPABILITIES},
    }


def _is_number(v) -> bool:
    if isinstance(v, bool) or not isinstance(v, int | float):
        return False
    return v == v and abs(v) != float("inf")


def validate_limits(body) -> dict:
    """Same rules as the UI (limits.ts): caps >= 0 (0 disables), stop 1..100 integer,
    alert > 0 and below stop, override caps >= 0. Returns DRF-style nested details."""
    errors: dict = {}
    if not isinstance(body, dict) or not isinstance(body.get("defaults"), dict):
        return {"defaults": ["This field is required."]}
    defaults, overrides = body["defaults"], body.get("overrides") or {}
    bad_caps = "Enter a number, 0 or more (0 disables the cap)."
    d_err: dict = {}
    for key in CAP_KEYS:
        v = defaults.get(key)
        if not (_is_number(v) and v >= 0):
            d_err[key] = [bad_caps]
    stop, alert = defaults.get("stop_threshold_pct"), defaults.get("alert_threshold_pct")
    stop_ok = isinstance(stop, int) and not isinstance(stop, bool) and 1 <= stop <= 100
    if not stop_ok:
        d_err["stop_threshold_pct"] = ["Enter a whole number from 1 to 100."]
    if not (_is_number(alert) and alert > 0):
        d_err["alert_threshold_pct"] = ["Enter a percentage greater than 0."]
    elif stop_ok and alert >= stop:
        d_err["alert_threshold_pct"] = ["Alert threshold must be below the stop threshold."]
    if defaults.get("enforcement") not in ENFORCEMENTS:
        d_err["enforcement"] = ["Must be hard_stop or alert_only."]
    if d_err:
        errors["defaults"] = d_err
    if not isinstance(overrides, dict):
        errors["overrides"] = ["Must be an object."]
        return errors
    o_err: dict = {}
    for capability, row in overrides.items():
        if capability not in CAPABILITIES:
            o_err[capability] = ["Unknown capability."]
        elif not isinstance(row, dict):
            o_err[capability] = ["Must be an object."]
        else:
            row_err = {}
            for key, v in row.items():
                if key not in CAP_KEYS:
                    row_err[key] = ["Unknown limit."]
                elif v is not None and not (_is_number(v) and v >= 0):
                    row_err[key] = ["Enter 0 or more, or clear to inherit."]
            if row_err:
                o_err[capability] = row_err
    if o_err:
        errors["overrides"] = o_err
    return errors


def save_limits(tenant, actor, body) -> dict:
    errors = validate_limits(body)
    if errors:
        raise LimitsInvalid(errors)
    defaults = body["defaults"]
    overrides = {
        c: {k: v for k, v in row.items() if v is not None}
        for c, row in (body.get("overrides") or {}).items()
        if any(v is not None for v in row.values())
    }
    with transaction.atomic():
        limits = get_limits(tenant)
        before = limits_snapshot(tenant)
        limits.daily_token_cap = int(defaults["daily_token_cap"])
        limits.monthly_token_cap = int(defaults["monthly_token_cap"])
        limits.monthly_cost_cap_inr = Decimal(str(defaults["monthly_cost_cap_inr"]))
        limits.alert_threshold_pct = int(defaults["alert_threshold_pct"])
        limits.stop_threshold_pct = int(defaults["stop_threshold_pct"])
        limits.enforcement = defaults["enforcement"]
        limits.overrides = overrides
        limits.updated_at = timezone.now()
        limits.save()
        after = limits_snapshot(tenant)
        record(
            actor,
            "ai.limits.updated",
            ("AiLimits", str(limits.pk)),
            tenant=tenant,
            data={"before": {k: before[k] for k in ("defaults", "overrides")},
                  "after": {k: after[k] for k in ("defaults", "overrides")}},
        )
    return after


# ----------------------------------------------------------------------------- capability state
def _state_row(tenant, capability: str, *, lock: bool = False) -> AiCapabilityState:
    qs = AiCapabilityState.objects.select_for_update() if lock else AiCapabilityState.objects
    row = qs.filter(tenant=tenant, capability=capability).first()
    if row is None:
        row, _ = AiCapabilityState.objects.get_or_create(tenant=tenant, capability=capability)
        if lock:
            row = AiCapabilityState.objects.select_for_update().get(pk=row.pk)
    return row


def _last_run_at(tenant, capability: str):
    agent = AGENT_BY_CAPABILITY.get(capability)
    if agent is None:
        return None
    return (
        AgentRun.objects.filter(tenant=tenant, agent=agent)
        .order_by("-created_at")
        .values_list("created_at", flat=True)
        .first()
    )


def _iso(dt):
    return dt.astimezone(UTC).isoformat().replace("+00:00", "Z") if dt else None


def capability_dict(tenant, row: AiCapabilityState, limits: AiLimits | None = None) -> dict:
    limits = limits or get_limits(tenant)
    caps = effective_caps(limits, row.capability)
    used = consumption(tenant, row.capability)
    pct = max((_pct(used[_USED_KEY[k]], caps[k]) for k in CAP_KEYS), default=0.0)
    out = {
        "key": row.capability,
        "name": CAPABILITY_LABEL[row.capability],
        "state": row.state,
        "cap_used_pct": round(pct, 1),
        "last_run_at": _iso(_last_run_at(tenant, row.capability)),
    }
    if row.state == AiCapabilityState.State.BLOCKED:
        out["blocked_reason"] = {
            "limit": row.blocked_limit,
            "value": _num(row.blocked_value),
            "cap": _num(row.blocked_cap),
            "fired_at": _iso(row.blocked_at),
        }
    return out


def list_capabilities(tenant) -> list[dict]:
    limits = get_limits(tenant)
    return [capability_dict(tenant, _state_row(tenant, c), limits) for c in CAPABILITIES]


def _blocking_limit(tenant, row, limits, now):
    """(limit, used, cap) of the first hard-stop limit that is reached, else None."""
    if limits.enforcement != "hard_stop":
        return None
    caps, used = effective_caps(limits, row.capability), consumption(tenant, row.capability, now)
    for key in CAP_KEYS:
        cap = caps[key]
        if not cap or cap <= 0:  # 0 disables the cap
            continue
        if row.exempt_limit == key and row.exempt_until and now < row.exempt_until:
            continue  # an admin approved this limit for the rest of its period
        if _pct(used[_USED_KEY[key]], cap) >= limits.stop_threshold_pct:
            return key, used[_USED_KEY[key]], cap
    return None


def check(tenant, capability: str) -> Decision:
    """Budget check before (and after) an agent call. Blocks the capability when a hard-stop
    limit is reached. Not allowed when the capability is paused or blocked."""
    now = timezone.now()
    with transaction.atomic():
        row = _state_row(tenant, capability, lock=True)
        if row.state != AiCapabilityState.State.ACTIVE:
            return Decision(False, row.state, _reason(row))
        hit = _blocking_limit(tenant, row, get_limits(tenant), now)
        if hit is None:
            return Decision(True, row.state)
        key, used, cap = hit
        row.state = AiCapabilityState.State.BLOCKED
        row.blocked_limit, row.blocked_at = key, now
        row.blocked_value, row.blocked_cap = Decimal(str(used)), Decimal(str(cap))
        row.updated_at = now
        row.save()
        record(
            SYSTEM,
            "ai.capability.blocked",
            ("AiCapability", capability),
            tenant=tenant,
            data={"capability": capability, "limit": key, "value": _num(used), "cap": _num(cap)},
        )
        return Decision(False, row.state, _reason(row))


def _reason(row) -> dict | None:
    if row.state == AiCapabilityState.State.BLOCKED:
        return {
            "limit": row.blocked_limit,
            "value": _num(row.blocked_value),
            "cap": _num(row.blocked_cap),
        }
    return None


def _target(capability: str) -> str:
    if capability not in CAPABILITIES:
        raise UnknownCapability(capability)
    return capability


def pause(tenant, actor, capability: str, comment: str = "") -> dict:
    _target(capability)
    with transaction.atomic():
        row = _state_row(tenant, capability, lock=True)
        if row.state == AiCapabilityState.State.BLOCKED:
            raise CapabilityConflict("A blocked capability can only be approved and resumed.")
        if row.state != AiCapabilityState.State.PAUSED:
            row.state, row.updated_at = AiCapabilityState.State.PAUSED, timezone.now()
            row.save()
            record(
                actor, "ai.capability.paused", ("AiCapability", capability), tenant=tenant,
                data={"capability": capability, "comment": comment},
            )
        return capability_dict(tenant, row)


def resume(tenant, actor, capability: str, comment: str = "") -> dict:
    """Resume a paused capability, or approve a blocked one (that limit is then exempt until the
    end of its day / month). Cases whose analysis was refused are restarted after commit."""
    _target(capability)
    now = timezone.now()
    restart = False
    with transaction.atomic():
        row = _state_row(tenant, capability, lock=True)
        previous = row.state
        if previous != AiCapabilityState.State.ACTIVE:
            if previous == AiCapabilityState.State.BLOCKED:
                limit = row.blocked_limit
                row.exempt_limit = limit
                row.exempt_until = (
                    _day_start(now) + timedelta(days=1)
                    if limit == "daily_token_cap"
                    else _next_month(_month_start(now))
                )
            data = {"capability": capability, "from_state": previous, "comment": comment}
            if previous == AiCapabilityState.State.BLOCKED:
                data.update(approved_limit=row.blocked_limit, exempt_until=_iso(row.exempt_until))
            row.state, row.updated_at = AiCapabilityState.State.ACTIVE, now
            row.blocked_limit, row.blocked_at = "", None
            row.blocked_value = row.blocked_cap = None
            row.save()
            record(
                actor,
                "ai.capability.approved" if previous == "blocked" else "ai.capability.resumed",
                ("AiCapability", capability),
                tenant=tenant,
                data=data,
            )
            restart = True
        result = capability_dict(tenant, row)
        if restart:
            transaction.on_commit(lambda: restart_refused_cases(tenant, capability))
    return result


def restart_refused_cases(tenant, capability: str) -> int:
    """Re-run the analysis of cases that are still ANALYZING and were refused for `capability`."""
    from apps.workflow.hooks import AnalysisRequest

    from .agents import runner
    from .agents.config import AgentError, backend_name

    try:
        if backend_name() == "none":
            return 0
    except AgentError:
        return 0
    case_ids = {
        a.entity_id
        for a in AuditEvent.objects.filter(
            tenant=tenant, action=REFUSED_ACTION, data__capability=capability
        ).only("entity_id")
    }
    started = 0
    for case in RiskCase.objects.filter(
        tenant=tenant, pk__in=case_ids, status=RiskCase.Status.ANALYZING
    ):
        try:
            runner.submit(
                AnalysisRequest(
                    tenant_id=tenant.pk,
                    risk_case_id=case.pk,
                    round=case.analysis_round,
                    reason="capability_resumed",
                    feedback="",
                    correlation_id=str(case.correlation_id or ""),
                )
            )
            started += 1
        except Exception:
            logger.exception("restart of analysis for %s failed", case.pk)
    return started


# ----------------------------------------------------------------------------- agents registry
def agents_registry(tenant) -> list[dict]:
    """GET /agents: Supplier Safeguard follows its two AI capabilities, Lifecycle has none."""
    states = {c["key"]: c for c in list_capabilities(tenant)}
    safeguard = [states["risk_analyst"], states["recovery_planner"]]
    blocked = [c for c in safeguard if c["state"] == "blocked"]
    paused = [c for c in safeguard if c["state"] == "paused"]
    status, reason = "ACTIVE", None
    if blocked:
        status = "BLOCKED"
        parts = [
            f"{c['name']}: {c['blocked_reason']['limit'].replace('_', ' ')} reached "
            f"({c['blocked_reason']['value']} of {c['blocked_reason']['cap']})"
            for c in blocked
        ]
        reason = "Budget limit reached, waiting for admin approval. " + "; ".join(parts)
    elif paused:
        status = "PAUSED"
        reason = "Paused by an admin: " + ", ".join(c["name"] for c in paused)
    return [
        {
            "id": "supplier-safeguard",
            "name": "Supplier Safeguard",
            "description": (
                "Detects supplier disruptions, finds the affected purchase orders and "
                "recommends recovery options for approval."
            ),
            "status": status,
            "status_reason": reason,
        },
        {
            "id": "supplier-lifecycle",
            "name": "Supplier Lifecycle Management",
            "description": (
                "Runs supplier onboarding, qualification, performance monitoring and "
                "offboarding from one place."
            ),
            "status": "ACTIVE",
            "status_reason": None,
        },
    ]


# ----------------------------------------------------------------------------- usage + billing
class RangeInvalid(Exception):
    def __init__(self, details: dict):
        super().__init__("Invalid date range.")
        self.details = details


def parse_range(params) -> tuple[date, date]:
    details: dict = {}
    parsed = {}
    for name in ("from", "to"):
        raw = params.get(name)
        try:
            if not raw or len(raw) != 10:
                raise ValueError
            parsed[name] = date.fromisoformat(raw)
        except ValueError:
            details[name] = ["Required, format YYYY-MM-DD."]
    if not details:
        if parsed["from"] > parsed["to"]:
            details["from"] = ['Must not be after "to".']
        elif (parsed["to"] - parsed["from"]).days + 1 > MAX_RANGE_DAYS:
            details["to"] = [f"Range is limited to {MAX_RANGE_DAYS} days."]
    if details:
        raise RangeInvalid(details)
    return parsed["from"], parsed["to"]


def _bounds(d_from: date, d_to: date):
    start = datetime(d_from.year, d_from.month, d_from.day, tzinfo=UTC)
    return start, datetime(d_to.year, d_to.month, d_to.day, tzinfo=UTC) + timedelta(days=1)


def usage_report(tenant, d_from: date, d_to: date) -> dict:
    start, end = _bounds(d_from, d_to)
    runs = AgentRun.objects.filter(tenant=tenant, created_at__gte=start, created_at__lt=end)
    per_day: dict = {}
    for row in (
        runs.annotate(day=TruncDate("created_at", tzinfo=UTC))
        .values("day", "agent")
        .annotate(tokens=Sum(F("tokens_in") + F("tokens_out")))
    ):
        per_day[(row["day"], row["agent"])] = row["tokens"] or 0
    days = []
    for i in range((d_to - d_from).days + 1):
        day = d_from + timedelta(days=i)
        days.append(
            {
                "date": day.isoformat(),
                "tokens": {
                    c: per_day.get((day, AGENT_BY_CAPABILITY.get(c)), 0)
                    for c in CAPABILITIES
                },
            }
        )
    agg = {
        r["agent"]: r
        for r in runs.values("agent").annotate(
            n=Count("pk"),
            tin=Sum("tokens_in"),
            tout=Sum("tokens_out"),
            latency=Avg("latency_ms"),
            cost=Sum("cost"),
        )
    }
    blocked: dict = {}
    for data in AuditEvent.objects.filter(
        tenant=tenant, action=REFUSED_ACTION, timestamp__gte=start, timestamp__lt=end
    ).values_list("data", flat=True):
        cap = (data or {}).get("capability")
        blocked[cap] = blocked.get(cap, 0) + 1
    by_capability = []
    for c in CAPABILITIES:
        a = agg.get(AGENT_BY_CAPABILITY.get(c), {})
        by_capability.append(
            {
                "capability": c,
                "label": CAPABILITY_LABEL[c],
                "runs": a.get("n", 0),
                "tokens_in": a.get("tin") or 0,
                "tokens_out": a.get("tout") or 0,
                "avg_latency_ms": round(a.get("latency") or 0),
                "cost_inr": round(float(a.get("cost") or 0), 2),
                "blocked_runs": blocked.get(c, 0),
            }
        )
    tokens = sum(r["tokens_in"] + r["tokens_out"] for r in by_capability)
    mtd = month_to_date(tenant)
    return {
        "from": d_from.isoformat(),
        "to": d_to.isoformat(),
        "currency": "INR",
        "days": days,
        "by_capability": by_capability,
        "totals": {
            "credits_used": round(tokens / 1000),
            "tokens": tokens,
            "runs": sum(r["runs"] for r in by_capability),
            "cost_inr": round(sum(r["cost_inr"] for r in by_capability), 2),
            "blocked_runs": sum(r["blocked_runs"] for r in by_capability),
        },
        "month_to_date": mtd,
    }


def month_to_date(tenant, now: datetime | None = None) -> dict:
    now = now or timezone.now()
    row = AgentRun.objects.filter(tenant=tenant, created_at__gte=_month_start(now)).aggregate(
        tokens=Sum(F("tokens_in") + F("tokens_out")), cost=Sum("cost")
    )
    return {"tokens": row["tokens"] or 0, "cost_inr": round(float(row["cost"] or 0), 2)}


def _plan(tenant) -> dict:
    plan = dict(DEFAULT_PLAN)
    custom = (tenant.settings or {}).get("billing") if isinstance(tenant.settings, dict) else None
    if isinstance(custom, dict):
        for key, default in DEFAULT_PLAN.items():
            value = custom.get(key)
            if isinstance(default, str) and isinstance(value, str) and value:
                plan[key] = value
            elif _is_number(value) and value >= 0 and not isinstance(default, str):
                plan[key] = value
    return plan


def billing_estimate(tenant, now: datetime | None = None) -> dict:
    """Estimate from usage totals; no payments or invoices exist (FR-20 is 2027)."""
    now = now or timezone.now()
    plan = _plan(tenant)
    start = _month_start(now)
    end_excl = _next_month(start)
    used = round(month_to_date(tenant, now)["tokens"] / 1000)
    elapsed = (now.date() - start.date()).days + 1
    total = (end_excl - start).days
    projected_credits = round(used / elapsed * total)
    extra = max(0, projected_credits - plan["included_credits"])
    overage = extra * plan["overage_rate_inr_per_credit"]
    return {
        "currency": "INR",
        "plan": plan,
        "credit_balance": max(0, plan["included_credits"] - used),
        "credits_used": used,
        "period": {
            "start": start.date().isoformat(),
            "end": (end_excl - timedelta(days=1)).date().isoformat(),
        },
        "projected_month_end_spend_inr": round(plan["monthly_fee_inr"] + overage, 2),
        "invoices": [],
    }

