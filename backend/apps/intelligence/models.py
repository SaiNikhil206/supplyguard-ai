"""N-16 AI governance state: capability state (active/paused/blocked) and budget limits per tenant.

Usage itself is not stored twice: it lives on `core.AgentRun` (tokens, cost, latency) and the
usage endpoints aggregate it.
"""

from django.db import models
from django.utils import timezone

from apps.core.models import TenantOwned

CAPABILITIES = ("risk_analyst", "recovery_planner", "whatif_simulator", "evidence_check")
CAPABILITY_LABEL = {
    "risk_analyst": "Risk Analyst",
    "recovery_planner": "Recovery Planner",
    "whatif_simulator": "What-if Simulator",
    "evidence_check": "Evidence Check",
}
# AgentRun.agent -> capability key
CAPABILITY_BY_AGENT = {"RISK_ANALYST": "risk_analyst", "RECOVERY_PLANNER": "recovery_planner"}
AGENT_BY_CAPABILITY = {v: k for k, v in CAPABILITY_BY_AGENT.items()}


class AiCapabilityState(TenantOwned):
    """Run state of one AI capability for one tenant. Only a service changes it (audited)."""

    class State(models.TextChoices):
        ACTIVE = "active"
        PAUSED = "paused"
        BLOCKED = "blocked"

    capability = models.CharField(max_length=24)
    state = models.CharField(max_length=8, choices=State.choices, default=State.ACTIVE)
    # Why it is blocked (state == blocked): the limit that fired, the value and the cap then.
    blocked_limit = models.CharField(max_length=24, blank=True, default="")
    blocked_value = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True)
    blocked_cap = models.DecimalField(max_digits=16, decimal_places=2, null=True, blank=True)
    blocked_at = models.DateTimeField(null=True, blank=True)
    # An admin approved a blocked capability: that one limit is not enforced until `exempt_until`
    # (end of the day / month the limit counts), so the approval is not undone by the next call.
    exempt_limit = models.CharField(max_length=24, blank=True, default="")
    exempt_until = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["tenant", "capability"], name="uniq_aicapabilitystate_tenant_capability"
            ),
            models.CheckConstraint(
                condition=models.Q(state__in=["active", "paused", "blocked"]),
                name="aicapabilitystate_state_valid",
            ),
        ]


class AiLimits(TenantOwned):
    """Budget limits of a tenant: defaults plus per-capability overrides (absent = inherit)."""

    daily_token_cap = models.BigIntegerField(default=400_000)
    monthly_token_cap = models.BigIntegerField(default=6_000_000)
    monthly_cost_cap_inr = models.DecimalField(max_digits=14, decimal_places=2, default=40_000)
    alert_threshold_pct = models.PositiveSmallIntegerField(default=80)
    stop_threshold_pct = models.PositiveSmallIntegerField(default=100)
    enforcement = models.CharField(max_length=10, default="hard_stop")
    # {"<capability>": {"daily_token_cap": n, ...}}
    overrides = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name_plural = "AI limits"
        constraints = [
            models.UniqueConstraint(fields=["tenant"], name="uniq_ailimits_tenant"),
        ]
