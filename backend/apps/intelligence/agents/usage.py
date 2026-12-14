"""Token / cost / latency of one agent call (N-16, S-06 d).

A backend calls `record(...)` while it runs; the orchestrator brackets each call with `begin()` /
`finish()` and stores the result on the `AgentRun` it writes. The collector is a ContextVar, so
each analysis thread has its own. With nothing recorded (the `none` stub) the values are 0.

Cost is derived from the tokens with the INR rates below (per 1,000 tokens; the same profile the
usage screen's mock used). Override with settings AI_RATE_INR_PER_1K_IN / _OUT.
"""

import time
from contextvars import ContextVar
from dataclasses import dataclass
from decimal import Decimal

from django.conf import settings

CURRENCY = "INR"
DEFAULT_IN_RATE = Decimal("0.9")
DEFAULT_OUT_RATE = Decimal("3.6")


@dataclass(frozen=True)
class Usage:
    tokens_in: int = 0
    tokens_out: int = 0
    cost: Decimal = Decimal("0")
    latency_ms: int = 0
    model: str = ""

    def as_fields(self) -> dict:
        return {
            "tokens_in": self.tokens_in,
            "tokens_out": self.tokens_out,
            "cost": self.cost,
            "currency": CURRENCY,
            "latency_ms": self.latency_ms,
            "model": self.model[:80],
        }


_state: ContextVar[dict | None] = ContextVar("agent_usage", default=None)


def estimate_tokens(text: str) -> int:
    """Rough count (4 characters per token) for backends that report no usage."""
    return max(1, len(text) // 4) if text else 0


def cost_for(tokens_in: int, tokens_out: int) -> Decimal:
    rate_in = Decimal(str(getattr(settings, "AI_RATE_INR_PER_1K_IN", DEFAULT_IN_RATE)))
    rate_out = Decimal(str(getattr(settings, "AI_RATE_INR_PER_1K_OUT", DEFAULT_OUT_RATE)))
    return (
        Decimal(tokens_in) / 1000 * rate_in + Decimal(tokens_out) / 1000 * rate_out
    ).quantize(Decimal("0.0001"))


def begin() -> None:
    _state.set({"in": 0, "out": 0, "model": "", "t0": time.monotonic()})


def record(tokens_in: int = 0, tokens_out: int = 0, model: str = "") -> None:
    """Add the usage of one request (a call may retry; each attempt that answered counts)."""
    state = _state.get()
    if state is None:
        return
    state["in"] += max(0, int(tokens_in or 0))
    state["out"] += max(0, int(tokens_out or 0))
    if model:
        state["model"] = str(model)


def finish() -> Usage:
    state = _state.get()
    _state.set(None)
    if state is None:
        return Usage()
    return Usage(
        tokens_in=state["in"],
        tokens_out=state["out"],
        cost=cost_for(state["in"], state["out"]),
        latency_ms=int((time.monotonic() - state["t0"]) * 1000),
        model=state["model"],
    )
