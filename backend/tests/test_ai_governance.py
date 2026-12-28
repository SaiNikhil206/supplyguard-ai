"""N-16 AI governance (S-06 c/d/e): usage on AgentRun, budget stop, capability state, endpoints."""

from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace

import pytest
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.core.models import AgentRun, RiskCase
from apps.intelligence import governance as gov
from apps.intelligence.agents.orchestrator import run_analysis_for_case
from apps.intelligence.models import AiCapabilityState, AiLimits
from tests.factories import make_agent_run, make_tenant, make_user
from tests.helpers import jwt_client
from tests.test_agents import acme, case, fake_claude, mock_backend, reply  # noqa: F401 (fixtures)

pytestmark = pytest.mark.django_db
API = "/api/v1/"
CAP = API + "admin/ai-capabilities/"


@pytest.fixture
def sync_mock(monkeypatch):
    monkeypatch.setenv("OFFLINE_CORRELATION", "1")
    monkeypatch.setenv("AGENT_BACKEND", "mock")
    monkeypatch.setenv("AGENT_RUN_SYNC", "1")


@pytest.fixture
def admin(acme):  # noqa: F811
    return jwt_client(make_user(acme, role="ADMIN"))


def audits(action, tenant=None):
    qs = AuditEvent.objects.filter(action=action)
    return qs.filter(tenant=tenant) if tenant else qs


def set_limits(tenant, **kw):
    limits = gov.get_limits(tenant)
    for k, v in kw.items():
        setattr(limits, k, v)
    limits.save()
    return limits


# ---------------------------------------------------------------------------- usage recording
def test_mock_backend_records_estimated_usage_on_each_agent_run(case, sync_mock):  # noqa: F811
    assert run_analysis_for_case(case) is True
    runs = list(AgentRun.objects.filter(risk_case=case))
    assert {r.agent for r in runs} == {"RISK_ANALYST", "RECOVERY_PLANNER"}
    for run in runs:
        assert run.tokens_in > 0 and run.tokens_out > 0 and run.cost > 0
        assert run.currency == "INR" and run.model == "mock"


def test_claude_backend_records_reported_tokens_and_cost(case, fake_claude):  # noqa: F811
    risk = mock_backend.run_risk_analyst(case)
    plan = mock_backend.run_recovery_planner(case, risk)
    first, second = reply(risk), reply(plan)
    first.usage = SimpleNamespace(input_tokens=1000, output_tokens=500)
    second.usage = SimpleNamespace(input_tokens=2000, output_tokens=1000)
    fake_claude(first, second)
    assert run_analysis_for_case(case) is True
    risk_run = AgentRun.objects.get(risk_case=case, agent="RISK_ANALYST")
    assert (risk_run.tokens_in, risk_run.tokens_out) == (1000, 500)
    assert risk_run.cost == Decimal("2.7000")  # 1 * 0.9 + 0.5 * 3.6 INR
    assert risk_run.model == "claude-sonnet-5-5" and risk_run.latency_ms >= 0
    plan_run = AgentRun.objects.get(risk_case=case, agent="RECOVERY_PLANNER")
    assert (plan_run.tokens_in, plan_run.tokens_out) == (2000, 1000)


def test_a_run_without_usage_stores_zero(acme):  # noqa: F811
    run = make_agent_run(acme)
    assert (run.tokens_in, run.tokens_out, run.cost, run.latency_ms) == (0, 0, 0, 0)


# ---------------------------------------------------------------------------- budget stop
def test_over_limit_blocks_the_agent_audits_the_refusal_and_keeps_the_case(
    case, acme, sync_mock  # noqa: F811
):
    make_agent_run(acme, case, tokens_in=8, tokens_out=4)  # already 12 tokens today
    set_limits(acme, daily_token_cap=10)
    assert run_analysis_for_case(case) is False
    case.refresh_from_db()
    assert case.status == RiskCase.Status.ANALYZING
    assert AgentRun.objects.filter(risk_case=case).count() == 1  # the agent was not called
    (refused,) = audits("analysis.refused", acme)
    assert refused.data["capability"] == "risk_analyst" and refused.data["state"] == "blocked"
    state = AiCapabilityState.objects.get(tenant=acme, capability="risk_analyst")
    assert state.state == "blocked" and state.blocked_limit == "daily_token_cap"
    assert (state.blocked_value, state.blocked_cap) == (12, 10)
    assert audits("ai.capability.blocked", acme).count() == 1
    # still blocked on the next try, no second "blocked" event
    assert run_analysis_for_case(case) is False
    assert audits("ai.capability.blocked", acme).count() == 1
    assert audits("analysis.refused", acme).count() == 2


def test_usage_recorded_by_a_call_blocks_the_next_one(case, acme, sync_mock):  # noqa: F811
    set_limits(acme, overrides={"risk_analyst": {"daily_token_cap": 1}})
    assert run_analysis_for_case(case) is True  # under the cap before the call: it runs
    assert AiCapabilityState.objects.get(tenant=acme, capability="risk_analyst").state == "blocked"
    assert (
        AiCapabilityState.objects.get(tenant=acme, capability="recovery_planner").state == "active"
    )


def test_monthly_cost_cap_blocks(acme):  # noqa: F811
    make_agent_run(acme, tokens_in=10, tokens_out=10, cost=Decimal("50"))
    set_limits(acme, monthly_cost_cap_inr=Decimal("40"))
    decision = gov.check(acme, "risk_analyst")
    assert not decision.allowed and decision.reason["limit"] == "monthly_cost_cap_inr"
    assert decision.reason["cap"] == 40


def test_alert_only_and_zero_caps_never_block(acme):  # noqa: F811
    make_agent_run(acme, tokens_in=500, tokens_out=500)
    set_limits(acme, daily_token_cap=10, enforcement="alert_only")
    assert gov.check(acme, "risk_analyst").allowed
    set_limits(acme, daily_token_cap=0, monthly_token_cap=0, monthly_cost_cap_inr=0,
               enforcement="hard_stop")
    assert gov.check(acme, "risk_analyst").allowed


def test_usage_of_another_tenant_does_not_count(acme):  # noqa: F811
    other = make_tenant("TEN-OTHER")
    make_agent_run(other, tokens_in=9999, tokens_out=9999)
    set_limits(acme, daily_token_cap=100)
    assert gov.check(acme, "risk_analyst").allowed


def test_admin_approval_resumes_exempts_the_limit_and_restarts_the_case(
    case, acme, admin, sync_mock, django_capture_on_commit_callbacks  # noqa: F811
):
    make_agent_run(acme, case, tokens_in=8, tokens_out=4)
    set_limits(acme, daily_token_cap=10)
    assert run_analysis_for_case(case) is False
    with django_capture_on_commit_callbacks(execute=True):
        r = admin.post(
            API + "admin/ai-capabilities/risk_analyst/resume", {"comment": "ok"}, format="json"
        )
    assert r.status_code == 200 and r.json()["state"] == "active"
    case.refresh_from_db()
    assert case.status == RiskCase.Status.PENDING_APPROVAL  # restarted after commit
    (approved,) = audits("ai.capability.approved", acme)
    assert approved.data["comment"] == "ok" and approved.data["approved_limit"] == "daily_token_cap"
    assert approved.actor.startswith("USR")
    assert gov.check(acme, "risk_analyst").allowed  # still over the cap, but approved for today


def test_exemption_ends_with_the_period(acme):  # noqa: F811
    make_agent_run(acme, tokens_in=8, tokens_out=4)
    set_limits(acme, daily_token_cap=10)
    assert not gov.check(acme, "risk_analyst").allowed
    gov.resume(acme, "SYSTEM", "risk_analyst")
    state = AiCapabilityState.objects.get(tenant=acme, capability="risk_analyst")
    state.exempt_until = timezone.now() - timedelta(seconds=1)
    state.save()
    assert not gov.check(acme, "risk_analyst").allowed


def test_a_failing_budget_check_does_not_stop_the_analysis(case, sync_mock, monkeypatch):  # noqa: F811
    monkeypatch.setattr(gov, "check", lambda *a, **k: 1 / 0)
    assert run_analysis_for_case(case) is True


# ---------------------------------------------------------------------------- endpoints
ADMIN_ONLY = [
    ("get", "admin/ai-usage?from=2026-12-01&to=2026-12-02"),
    ("get", "admin/ai-limits"),
    ("get", "admin/ai-capabilities"),
    ("get", "admin/billing"),
    ("put", "admin/ai-limits"),
    ("post", "admin/ai-capabilities/risk_analyst/pause"),
    ("post", "admin/ai-capabilities/risk_analyst/resume"),
]


@pytest.mark.parametrize("role", ["PROCUREMENT_MANAGER", "OPS_MANAGER", "VIEWER"])
def test_ai_admin_endpoints_refuse_other_roles(acme, role):  # noqa: F811
    client = jwt_client(make_user(acme, role=role))
    for method, path in ADMIN_ONLY:
        assert getattr(client, method)(API + path, {}, format="json").status_code == 403, path


def test_ai_admin_endpoints_need_a_login(acme):  # noqa: F811
    from rest_framework.test import APIClient

    for method, path in ADMIN_ONLY:
        assert getattr(APIClient(), method)(API + path).status_code == 401, path


def test_agents_registry_is_readable_by_every_role_and_follows_capability_state(acme, admin):  # noqa: F811
    viewer = jwt_client(make_user(acme, role="VIEWER"))
    rows = viewer.get(API + "agents").json()
    assert [(a["id"], a["status"], a["status_reason"]) for a in rows] == [
        ("supplier-safeguard", "ACTIVE", None),
        ("supplier-lifecycle", "ACTIVE", None),
    ]
    assert set(rows[0]) == {"id", "name", "description", "status", "status_reason"}
    admin.post(CAP + "recovery_planner/pause", {}, format="json")
    safeguard = viewer.get(API + "agents").json()[0]
    assert safeguard["status"] == "PAUSED" and "Recovery Planner" in safeguard["status_reason"]
    make_agent_run(acme, tokens_in=50, tokens_out=0)
    set_limits(acme, daily_token_cap=10)
    gov.check(acme, "risk_analyst")
    safeguard = viewer.get(API + "agents").json()[0]
    assert safeguard["status"] == "BLOCKED" and "admin approval" in safeguard["status_reason"]


def test_capabilities_lifecycle_pause_resume_conflict_and_audit(acme, admin):  # noqa: F811
    rows = admin.get(API + "admin/ai-capabilities").json()
    assert [r["key"] for r in rows] == [
        "risk_analyst", "recovery_planner", "whatif_simulator", "evidence_check"
    ]
    assert all(r["state"] == "active" and r["last_run_at"] is None for r in rows)
    r = admin.post(CAP + "evidence_check/pause", {"comment": "hold"}, format="json")
    assert r.status_code == 200 and r.json()["state"] == "paused"
    # pausing twice is a no-op
    assert admin.post(CAP + "evidence_check/pause", {}, format="json").status_code == 200
    assert audits("ai.capability.paused", acme).count() == 1
    r = admin.post(CAP + "evidence_check/resume", {}, format="json")
    assert r.json()["state"] == "active" and audits("ai.capability.resumed", acme).count() == 1
    assert admin.post(CAP + "evidence_check/resume", {}, format="json").status_code == 200
    assert audits("ai.capability.resumed", acme).count() == 1  # active -> resume is a no-op
    # blocked: pause is a conflict, resume approves
    make_agent_run(acme, tokens_in=50)
    set_limits(acme, daily_token_cap=10)
    gov.check(acme, "risk_analyst")
    blocked = next(
        r for r in admin.get(API + "admin/ai-capabilities").json() if r["key"] == "risk_analyst"
    )
    assert blocked["state"] == "blocked" and blocked["cap_used_pct"] == 500.0
    assert blocked["blocked_reason"]["limit"] == "daily_token_cap"
    assert blocked["blocked_reason"]["value"] == 50 and blocked["blocked_reason"]["cap"] == 10
    assert blocked["last_run_at"].endswith("Z")
    assert admin.post(CAP + "risk_analyst/pause", {}, format="json").status_code == 409
    assert admin.post(CAP + "nope/pause", {}, format="json").status_code == 404
    bad = admin.post(CAP + "risk_analyst/resume", {"comment": 5}, format="json")
    assert bad.status_code == 400


def test_capability_state_is_per_tenant(acme, admin):  # noqa: F811
    other_admin = jwt_client(make_user(make_tenant("TEN-OTHER"), role="ADMIN"))
    admin.post(CAP + "risk_analyst/pause", {}, format="json")
    mine = admin.get(API + "admin/ai-capabilities").json()[0]["state"]
    theirs = other_admin.get(API + "admin/ai-capabilities").json()[0]["state"]
    assert (mine, theirs) == ("paused", "active")


def test_usage_totals_per_day_capability_and_tenant(acme, admin, case, sync_mock):  # noqa: F811
    assert run_analysis_for_case(case) is True
    make_agent_run(make_tenant("TEN-OTHER"), tokens_in=777, tokens_out=0)  # not ours
    today = timezone.now().date().isoformat()
    body = admin.get(API + f"admin/ai-usage?from={today}&to={today}").json()
    assert body["from"] == body["to"] == today and body["currency"] == "INR"
    (day,) = body["days"]
    by = {c["capability"]: c for c in body["by_capability"]}
    assert list(by) == ["risk_analyst", "recovery_planner", "whatif_simulator", "evidence_check"]
    assert by["risk_analyst"]["runs"] == 1 and by["recovery_planner"]["runs"] == 1
    assert by["whatif_simulator"]["runs"] == 0
    risk = AgentRun.objects.get(risk_case=case, agent="RISK_ANALYST")
    assert day["tokens"]["risk_analyst"] == risk.tokens_in + risk.tokens_out
    assert by["risk_analyst"]["tokens_in"] == risk.tokens_in
    totals = body["totals"]
    assert totals["tokens"] == sum(c["tokens_in"] + c["tokens_out"] for c in by.values())
    assert totals["runs"] == 2 and totals["blocked_runs"] == 0 and totals["cost_inr"] > 0
    assert body["month_to_date"]["tokens"] == totals["tokens"]
    assert 777 not in (totals["tokens"],)


def test_usage_counts_refused_runs_and_ignores_other_days(acme, admin, case, sync_mock):  # noqa: F811
    make_agent_run(acme, case, tokens_in=8, tokens_out=4)
    set_limits(acme, daily_token_cap=10)
    run_analysis_for_case(case)
    today = timezone.now().date()
    body = admin.get(API + f"admin/ai-usage?from={today}&to={today}").json()
    assert body["totals"]["blocked_runs"] == 1
    assert {c["capability"]: c["blocked_runs"] for c in body["by_capability"]}["risk_analyst"] == 1
    yesterday = today - timedelta(days=1)
    old = admin.get(API + f"admin/ai-usage?from={yesterday}&to={yesterday}").json()
    assert old["totals"]["tokens"] == 0 and len(old["days"]) == 1


@pytest.mark.parametrize(
    "query,field",
    [
        ("", "from"),
        ("from=2026-12-01", "to"),
        ("from=12/01/2026&to=2026-12-02", "from"),
        ("from=2026-12-05&to=2026-12-01", "from"),
        ("from=2024-01-01&to=2026-12-01", "to"),
    ],
)
def test_usage_rejects_bad_ranges(admin, query, field):
    r = admin.get(API + "admin/ai-usage?" + query)
    assert r.status_code == 400
    assert field in r.json()["error"]["details"]


def test_limits_defaults_roundtrip_and_validation(acme, admin):  # noqa: F811
    body = admin.get(API + "admin/ai-limits").json()
    assert body["defaults"] == {
        "daily_token_cap": 400000, "monthly_token_cap": 6000000, "monthly_cost_cap_inr": 40000,
        "alert_threshold_pct": 80, "stop_threshold_pct": 100, "enforcement": "hard_stop",
    }
    assert body["overrides"] == {} and set(body["current"]) == set(gov.CAPABILITIES)
    assert body["current"]["risk_analyst"] == {
        "daily_tokens": 0, "monthly_tokens": 0, "monthly_cost_inr": 0
    }
    new = {
        "defaults": {**body["defaults"], "daily_token_cap": 5000, "alert_threshold_pct": 70},
        "overrides": {"whatif_simulator": {"daily_token_cap": 100}, "risk_analyst": {}},
    }
    r = admin.put(API + "admin/ai-limits", new, format="json")
    assert r.status_code == 200, r.content
    assert r.json()["defaults"]["daily_token_cap"] == 5000
    assert r.json()["overrides"] == {"whatif_simulator": {"daily_token_cap": 100}}
    assert admin.get(API + "admin/ai-limits").json()["defaults"]["alert_threshold_pct"] == 70
    (row,) = audits("ai.limits.updated", acme)
    assert row.data["before"]["defaults"]["daily_token_cap"] == 400000
    assert row.data["after"]["defaults"]["daily_token_cap"] == 5000
    assert AiLimits.objects.filter(tenant=acme).count() == 1


def test_limits_put_rejects_bad_values_and_changes_nothing(acme, admin):  # noqa: F811
    good = admin.get(API + "admin/ai-limits").json()
    d = good["defaults"]
    cases = {
        "defaults.daily_token_cap": {**d, "daily_token_cap": -1},
        "defaults.stop_threshold_pct": {**d, "stop_threshold_pct": 101},
        "defaults.alert_threshold_pct": {**d, "alert_threshold_pct": 100},
        "defaults.enforcement": {**d, "enforcement": "yolo"},
        "defaults.monthly_cost_cap_inr": {**d, "monthly_cost_cap_inr": "lots"},
    }
    for path, defaults in cases.items():
        body = {"defaults": defaults, "overrides": {}}
        r = admin.put(API + "admin/ai-limits", body, format="json")
        assert r.status_code == 400, path
        field = path.split(".")[1]
        assert field in r.json()["error"]["details"]["defaults"], path
    r = admin.put(
        API + "admin/ai-limits",
        {"defaults": d, "overrides": {"nope": {"daily_token_cap": 1},
                                      "risk_analyst": {"daily_token_cap": -5}}},
        format="json",
    )
    assert r.status_code == 400
    details = r.json()["error"]["details"]["overrides"]
    assert "nope" in details and "daily_token_cap" in details["risk_analyst"]
    assert admin.put(API + "admin/ai-limits", {}, format="json").status_code == 400
    assert admin.get(API + "admin/ai-limits").json()["defaults"] == good["defaults"]
    assert audits("ai.limits.updated", acme).count() == 0


def test_limits_current_shows_consumption_and_override_changes_the_stop(acme, admin):  # noqa: F811
    make_agent_run(acme, tokens_in=300, tokens_out=100, cost=Decimal("1.5"))
    cur = admin.get(API + "admin/ai-limits").json()["current"]
    assert cur["risk_analyst"] == {
        "daily_tokens": 400, "monthly_tokens": 400, "monthly_cost_inr": 1.5
    }
    d = admin.get(API + "admin/ai-limits").json()["defaults"]
    admin.put(
        API + "admin/ai-limits",
        {"defaults": d, "overrides": {"risk_analyst": {"daily_token_cap": 400}}},
        format="json",
    )
    assert not gov.check(acme, "risk_analyst").allowed
    assert gov.check(acme, "recovery_planner").allowed


def test_billing_estimate_is_derived_from_usage(acme, admin):  # noqa: F811
    make_agent_run(acme, tokens_in=1_200_000, tokens_out=800_000)
    body = admin.get(API + "admin/billing").json()
    assert body["currency"] == "INR" and body["invoices"] == []
    assert body["plan"] == {
        "name": "Growth", "monthly_fee_inr": 24999, "included_credits": 15000,
        "overage_rate_inr_per_credit": 2.5,
    }
    assert body["credits_used"] == 2000 and body["credit_balance"] == 13000
    start = timezone.now().date().replace(day=1)
    assert body["period"]["start"] == start.isoformat()
    assert body["period"]["end"] >= timezone.now().date().isoformat()
    assert body["projected_month_end_spend_inr"] >= 24999


def test_billing_plan_can_be_set_per_tenant(acme, admin):  # noqa: F811
    acme.settings = {**(acme.settings or {}), "billing": {"name": "Pro", "included_credits": 10}}
    acme.save()
    body = admin.get(API + "admin/billing").json()
    assert body["plan"]["name"] == "Pro" and body["plan"]["included_credits"] == 10
    assert body["plan"]["monthly_fee_inr"] == 24999
