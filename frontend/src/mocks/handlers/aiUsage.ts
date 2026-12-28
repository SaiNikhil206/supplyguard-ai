import { http, HttpResponse, type HttpHandler } from 'msw';
import {
  CAPABILITIES,
  CAPABILITY_LABEL,
  type AiLimits,
  type AiLimitsInput,
  type AiUsageDay,
  type AiUsageResponse,
  type BillingResponse,
  type CapabilityId,
  type CapabilityState,
  type CapabilityUsage,
  type Consumption,
} from '@/features/admin/ai-usage/api';
import { validateLimits } from '@/features/admin/ai-usage/limits';

/**
 * R-16 mocks: AI usage, billing, limits and capability pause/resume (backend: `apps/intelligence/governance_views.py`).
 * Data is synthetic but deterministic: every number is a pure function of (date, capability).
 * 1 credit = 1,000 tokens. Money is INR.
 */

const API = '*/api/v1';
const MAX_RANGE_DAYS = 366;

// --- deterministic synthetic data -------------------------------------------------------------

const PROFILE: Record<
  CapabilityId,
  { baseTokens: number; tokensPerRun: number; latencyMs: number; inRatePer1k: number; outRatePer1k: number }
> = {
  risk_analyst: { baseTokens: 150_000, tokensPerRun: 4_200, latencyMs: 3_200, inRatePer1k: 0.9, outRatePer1k: 3.6 },
  recovery_planner: { baseTokens: 110_000, tokensPerRun: 5_800, latencyMs: 4_800, inRatePer1k: 1.1, outRatePer1k: 4.4 },
  whatif_simulator: { baseTokens: 60_000, tokensPerRun: 7_500, latencyMs: 6_100, inRatePer1k: 0.5, outRatePer1k: 2.0 },
  evidence_check: { baseTokens: 70_000, tokensPerRun: 2_600, latencyMs: 1_900, inRatePer1k: 0.3, outRatePer1k: 1.2 },
};
const INPUT_SHARE = 0.72;
const PLAN = { name: 'Growth', monthly_fee_inr: 24_999, included_credits: 15_000, overage_rate_inr_per_credit: 2.5 };
const TOPUP_CREDITS = 2_000;

/** mulberry32 seeded from a string. */
function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface DayCap {
  tokensIn: number;
  tokensOut: number;
  runs: number;
  blocked: number;
  latencyMs: number;
  cost: number;
}

const dayCache = new Map<string, DayCap>();
function dayCap(date: string, cap: CapabilityId): DayCap {
  const key = `${date}|${cap}`;
  const hit = dayCache.get(key);
  if (hit) return hit;
  const p = PROFILE[cap];
  const r = rng(key);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const weekend = weekday === 0 || weekday === 6 ? 0.45 : 1;
  const tokens = Math.round(p.baseTokens * (0.75 + 0.5 * r()) * weekend);
  const tokensIn = Math.round(tokens * INPUT_SHARE);
  const tokensOut = tokens - tokensIn;
  const runs = Math.max(1, Math.round(tokens / (p.tokensPerRun * (0.9 + 0.2 * r()))));
  const blocked = r() < 0.18 ? Math.max(1, Math.round(runs * 0.03 * r() * 3)) : 0;
  const latencyMs = Math.round(p.latencyMs * (0.9 + 0.2 * r()));
  const cost = (tokensIn / 1000) * p.inRatePer1k + (tokensOut / 1000) * p.outRatePer1k;
  const out = { tokensIn, tokensOut, runs, blocked, latencyMs, cost };
  dayCache.set(key, out);
  return out;
}

// --- date helpers (UTC, ISO yyyy-mm-dd) --------------------------------------------------------

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => toIso(new Date(toDate(iso).getTime() + n * 86_400_000));
const daysBetween = (from: string, to: string) => Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
const todayIso = () => toIso(new Date());
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;
const monthEnd = (iso: string) => {
  const d = toDate(iso);
  return toIso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
};
const isValidIso = (s: string | null): s is string => !!s && ISO.test(s) && toIso(toDate(s)) === s;

function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

function sumTokens(from: string, to: string, caps: readonly CapabilityId[] = CAPABILITIES) {
  let tokens = 0;
  let cost = 0;
  for (const d of eachDay(from, to)) {
    for (const c of caps) {
      const x = dayCap(d, c);
      tokens += x.tokensIn + x.tokensOut;
      cost += x.cost;
    }
  }
  return { tokens, cost };
}

export function buildUsage(from: string, to: string): AiUsageResponse {
  const days: AiUsageDay[] = [];
  const agg = Object.fromEntries(
    CAPABILITIES.map((c) => [c, { runs: 0, in: 0, out: 0, blocked: 0, latencySum: 0, cost: 0, n: 0 }]),
  ) as Record<CapabilityId, { runs: number; in: number; out: number; blocked: number; latencySum: number; cost: number; n: number }>;
  for (const date of eachDay(from, to)) {
    const tokens = {} as Record<CapabilityId, number>;
    for (const c of CAPABILITIES) {
      const x = dayCap(date, c);
      tokens[c] = x.tokensIn + x.tokensOut;
      const a = agg[c];
      a.runs += x.runs;
      a.in += x.tokensIn;
      a.out += x.tokensOut;
      a.blocked += x.blocked;
      a.latencySum += x.latencyMs;
      a.cost += x.cost;
      a.n += 1;
    }
    days.push({ date, tokens });
  }
  const by_capability: CapabilityUsage[] = CAPABILITIES.map((c) => ({
    capability: c,
    label: CAPABILITY_LABEL[c],
    runs: agg[c].runs,
    tokens_in: agg[c].in,
    tokens_out: agg[c].out,
    avg_latency_ms: agg[c].n ? Math.round(agg[c].latencySum / agg[c].n) : 0,
    cost_inr: Math.round(agg[c].cost * 100) / 100,
    blocked_runs: agg[c].blocked,
  }));
  const tokens = by_capability.reduce((s, c) => s + c.tokens_in + c.tokens_out, 0);
  const today = todayIso();
  const mtd = sumTokens(monthStart(today), today);
  return {
    from,
    to,
    currency: 'INR',
    days,
    by_capability,
    totals: {
      credits_used: Math.round(tokens / 1000),
      tokens,
      runs: by_capability.reduce((s, c) => s + c.runs, 0),
      cost_inr: Math.round(by_capability.reduce((s, c) => s + c.cost_inr, 0) * 100) / 100,
      blocked_runs: by_capability.reduce((s, c) => s + c.blocked_runs, 0),
    },
    month_to_date: { tokens: mtd.tokens, cost_inr: Math.round(mtd.cost * 100) / 100 },
  };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function buildBilling(): BillingResponse {
  const today = todayIso();
  const start = monthStart(today);
  const end = monthEnd(today);
  const used = Math.round(sumTokens(start, today).tokens / 1000);
  const elapsed = daysBetween(start, today) + 1;
  const total = daysBetween(start, end) + 1;
  const projectedCredits = Math.round((used / elapsed) * total);
  const overage = Math.max(0, projectedCredits - PLAN.included_credits) * PLAN.overage_rate_inr_per_credit;
  const invoices = [];
  for (let i = 1; i <= 5; i++) {
    const d = toDate(start);
    d.setUTCMonth(d.getUTCMonth() - i);
    const mStart = toIso(d);
    const credits = Math.round(sumTokens(mStart, monthEnd(mStart)).tokens / 1000);
    const amount = PLAN.monthly_fee_inr + Math.max(0, credits - PLAN.included_credits) * PLAN.overage_rate_inr_per_credit;
    invoices.push({
      id: `INV-${mStart.slice(0, 4)}${mStart.slice(5, 7)}`,
      period: `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`,
      credits,
      amount_inr: Math.round(amount * 100) / 100,
      status: i === 1 ? ('due' as const) : ('paid' as const),
    });
  }
  return {
    currency: 'INR',
    plan: PLAN,
    credit_balance: Math.max(0, PLAN.included_credits + TOPUP_CREDITS - used),
    credits_used: used,
    period: { start, end },
    projected_month_end_spend_inr: Math.round((PLAN.monthly_fee_inr + overage) * 100) / 100,
    invoices,
  };
}

// --- limits (mutable, reset via resetAiUsageMock) -----------------------------------------------

const initialLimits = (): AiLimitsInput => ({
  defaults: {
    daily_token_cap: 400_000,
    monthly_token_cap: 6_000_000,
    monthly_cost_cap_inr: 40_000,
    alert_threshold_pct: 80,
    stop_threshold_pct: 100,
    enforcement: 'hard_stop',
  },
  overrides: { whatif_simulator: { daily_token_cap: 100_000 } },
});

let limits = initialLimits();

// --- capability state (R-17, mutable, reset via resetAiUsageMock) --------------------------------
// Deterministic seed: all capabilities healthy except Evidence Check (Paused). A clean demo opens with no cap-exceeded banner;
// tests that need the Blocked state call blockWhatIfSimulator().

const todayAt = (hhmm: string) => `${todayIso()}T${hhmm}:00Z`;

const initialCapabilities = (): CapabilityState[] => [
  { key: 'risk_analyst', name: CAPABILITY_LABEL.risk_analyst, state: 'active', cap_used_pct: 62.4, last_run_at: todayAt('09:58') },
  { key: 'recovery_planner', name: CAPABILITY_LABEL.recovery_planner, state: 'active', cap_used_pct: 48.1, last_run_at: todayAt('09:41') },
  { key: 'whatif_simulator', name: CAPABILITY_LABEL.whatif_simulator, state: 'active', cap_used_pct: 38.0, last_run_at: todayAt('08:46') },
  { key: 'evidence_check', name: CAPABILITY_LABEL.evidence_check, state: 'paused', cap_used_pct: 31.7, last_run_at: todayAt('07:15') },
];

let capabilities = initialCapabilities();

/** Test hook: put What-if Simulator into the Blocked state (daily token cap exceeded, 104.2% of a 100,000 cap). */
export function blockWhatIfSimulator() {
  capabilities = capabilities.map((c) =>
    c.key === 'whatif_simulator'
      ? {
          ...c,
          state: 'blocked' as const,
          blocked_reason: { limit: 'daily_token_cap' as const, value: 104_200, cap: 100_000, fired_at: todayAt('08:47') },
          cap_used_pct: 104.2,
        }
      : c,
  );
}

/** Reset mutable mock state (tests). */
export function resetAiUsageMock() {
  limits = initialLimits();
  capabilities = initialCapabilities();
}

function currentConsumption(): Record<CapabilityId, Consumption> {
  const today = todayIso();
  const start = monthStart(today);
  const out = {} as Record<CapabilityId, Consumption>;
  for (const c of CAPABILITIES) {
    const t = dayCap(today, c);
    const m = sumTokens(start, today, [c]);
    out[c] = { daily_tokens: t.tokensIn + t.tokensOut, monthly_tokens: m.tokens, monthly_cost_inr: Math.round(m.cost * 100) / 100 };
  }
  return out;
}

const snapshot = (): AiLimits => ({
  defaults: { ...limits.defaults },
  overrides: JSON.parse(JSON.stringify(limits.overrides)) as AiLimitsInput['overrides'],
  current: currentConsumption(),
});

// --- http ---------------------------------------------------------------------------------------

function err(status: number, code: string, message: string, request: Request, details: Record<string, unknown> = {}) {
  const cid = request.headers.get('X-Correlation-ID') ?? crypto.randomUUID();
  return HttpResponse.json(
    { error: { code, message, details, correlation_id: cid } },
    { status, headers: { 'X-Correlation-ID': cid } },
  );
}

/** Returns the caller's role, or an error Response when the bearer token is missing, bad or expired. */
function caller(request: Request): { role: string } | Response {
  const header = request.headers.get('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    const p = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4))) as { exp: number; role: string };
    if (claims.exp <= Math.floor(Date.now() / 1000)) throw new Error('expired');
    return { role: claims.role };
  } catch {
    return err(401, 'UNAUTHENTICATED', 'Authentication credentials were not provided or are invalid.', request);
  }
}

/** Nest "defaults.x" / "overrides.cap.x" error keys into DRF-style details. */
function nest(errors: Record<string, string>): Record<string, unknown> {
  const out: Record<string, Record<string, unknown> | unknown> = {};
  for (const [path, msg] of Object.entries(errors)) {
    const parts = path.split('.');
    let node = out as Record<string, unknown>;
    parts.slice(0, -1).forEach((p) => {
      node = (node[p] ??= {}) as Record<string, unknown>;
    });
    node[parts[parts.length - 1]] = [msg];
  }
  return out;
}

const isCapabilityId = (k: string): k is CapabilityId => (CAPABILITIES as readonly string[]).includes(k);

/** Shared by the three capability routes: 401 / 403 gate, then the lookup. */
function capabilityTarget(request: Request, key: string): { cap: CapabilityState } | Response {
  const who = caller(request);
  if (who instanceof Response) return who;
  if (who.role !== 'ADMIN') return err(403, 'FORBIDDEN', 'Permission denied.', request);
  const cap = isCapabilityId(key) ? capabilities.find((c) => c.key === key) : undefined;
  return cap ? { cap } : err(404, 'NOT_FOUND', 'Unknown capability.', request);
}

function setCapabilityState(cap: CapabilityState, state: CapabilityState['state']) {
  const next: CapabilityState = { ...cap, state };
  delete next.blocked_reason;
  capabilities = capabilities.map((c) => (c.key === cap.key ? next : c));
  return next;
}

export const aiUsageHandlers: HttpHandler[] = [
  http.get(`${API}/admin/ai-capabilities`, ({ request }) => {
    const who = caller(request);
    if (who instanceof Response) return who;
    if (who.role !== 'ADMIN') return err(403, 'FORBIDDEN', 'Permission denied.', request);
    return HttpResponse.json(capabilities);
  }),

  http.post(`${API}/admin/ai-capabilities/:key/pause`, ({ request, params }) => {
    const t = capabilityTarget(request, String(params.key));
    if (t instanceof Response) return t;
    if (t.cap.state === 'blocked') return err(409, 'CONFLICT', 'A blocked capability can only be approved and resumed.', request);
    return HttpResponse.json(setCapabilityState(t.cap, 'paused'));
  }),

  /** Approve and resume (clears Blocked) and manual Resume (clears Paused). Idempotent on Active. */
  http.post(`${API}/admin/ai-capabilities/:key/resume`, ({ request, params }) => {
    const t = capabilityTarget(request, String(params.key));
    if (t instanceof Response) return t;
    return HttpResponse.json(setCapabilityState(t.cap, 'active'));
  }),

  http.get(`${API}/admin/ai-usage`, ({ request }) => {
    const who = caller(request);
    if (who instanceof Response) return who;
    const url = new URL(request.url);
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const details: Record<string, string[]> = {};
    if (!isValidIso(from)) details.from = ['Required, format YYYY-MM-DD.'];
    if (!isValidIso(to)) details.to = ['Required, format YYYY-MM-DD.'];
    if (isValidIso(from) && isValidIso(to)) {
      if (from > to) details.from = ['Must not be after "to".'];
      else if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) details.to = [`Range is limited to ${MAX_RANGE_DAYS} days.`];
    }
    if (Object.keys(details).length) return err(400, 'VALIDATION_ERROR', 'Invalid date range.', request, details);
    return HttpResponse.json(buildUsage(from as string, to as string));
  }),

  http.get(`${API}/admin/billing`, ({ request }) => {
    const who = caller(request);
    if (who instanceof Response) return who;
    return HttpResponse.json(buildBilling());
  }),

  http.get(`${API}/admin/ai-limits`, ({ request }) => {
    const who = caller(request);
    if (who instanceof Response) return who;
    return HttpResponse.json(snapshot());
  }),

  http.put(`${API}/admin/ai-limits`, async ({ request }) => {
    const who = caller(request);
    if (who instanceof Response) return who;
    if (who.role !== 'ADMIN') return err(403, 'FORBIDDEN', 'Permission denied.', request);
    const body = (await request.json().catch(() => null)) as Partial<AiLimitsInput> | null;
    if (!body || typeof body.defaults !== 'object' || body.defaults === null) {
      return err(400, 'VALIDATION_ERROR', 'defaults is required.', request, { defaults: ['This field is required.'] });
    }
    const overrides = body.overrides ?? {};
    const errors = validateLimits({ defaults: body.defaults as unknown as Record<string, unknown>, overrides });
    if (body.defaults.enforcement !== 'hard_stop' && body.defaults.enforcement !== 'alert_only') {
      errors['defaults.enforcement'] = 'Must be hard_stop or alert_only.';
    }
    if (Object.keys(errors).length) return err(400, 'VALIDATION_ERROR', 'Invalid limits.', request, nest(errors));
    limits = { defaults: { ...(body.defaults as AiLimitsInput['defaults']) }, overrides };
    return HttpResponse.json(snapshot());
  }),
];
