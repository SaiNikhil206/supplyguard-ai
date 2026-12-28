import { apiFetch } from '@/api/client';

/**
 * MOCK-ONLY contract (R-16). The backend endpoints do not exist yet (team item S-06); these shapes
 * are what the MSW handlers in `src/mocks/handlers/aiUsage.ts` serve and what S-06 / CONTRACTS should adopt.
 */

export const CAPABILITIES = ['risk_analyst', 'recovery_planner', 'whatif_simulator', 'evidence_check'] as const;
export type CapabilityId = (typeof CAPABILITIES)[number];

export const CAPABILITY_LABEL: Record<CapabilityId, string> = {
  risk_analyst: 'Risk Analyst',
  recovery_planner: 'Recovery Planner',
  whatif_simulator: 'What-if Simulator',
  evidence_check: 'Evidence Check',
};

/** One chart colour per capability: a single blue family in shades (plus neutral slate), never a rainbow. */
export const CAPABILITY_COLOR: Record<CapabilityId, string> = {
  risk_analyst: 'hsl(var(--chart-1))',
  recovery_planner: 'hsl(var(--chart-2))',
  whatif_simulator: 'hsl(var(--chart-3))',
  evidence_check: 'hsl(var(--chart-4))',
};

/** GET /api/v1/admin/ai-usage?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive, max 366 days). 1 credit = 1,000 tokens. */
export interface AiUsageDay {
  date: string;
  tokens: Record<CapabilityId, number>;
}
export interface CapabilityUsage {
  capability: CapabilityId;
  label: string;
  runs: number;
  tokens_in: number;
  tokens_out: number;
  avg_latency_ms: number;
  cost_inr: number;
  blocked_runs: number;
}
export interface AiUsageResponse {
  from: string;
  to: string;
  currency: 'INR';
  days: AiUsageDay[];
  by_capability: CapabilityUsage[];
  totals: { credits_used: number; tokens: number; runs: number; cost_inr: number; blocked_runs: number };
  /** Calendar month to date (independent of the selected range); used for "% of monthly cap". */
  month_to_date: { tokens: number; cost_inr: number };
}

/** GET /api/v1/admin/billing */
export interface Invoice {
  id: string;
  period: string;
  credits: number;
  amount_inr: number;
  status: 'paid' | 'due';
}
export interface BillingResponse {
  currency: 'INR';
  plan: { name: string; monthly_fee_inr: number; included_credits: number; overage_rate_inr_per_credit: number };
  credit_balance: number;
  credits_used: number;
  period: { start: string; end: string };
  projected_month_end_spend_inr: number;
  invoices: Invoice[];
}

/** Limits. A cap override that is absent inherits the tenant default. Defaults apply to every capability individually. */
export interface CapValues {
  daily_token_cap: number;
  monthly_token_cap: number;
  monthly_cost_cap_inr: number;
}
export type Enforcement = 'hard_stop' | 'alert_only';
export interface LimitDefaults extends CapValues {
  alert_threshold_pct: number;
  stop_threshold_pct: number;
  enforcement: Enforcement;
}
export type LimitOverrides = Partial<Record<CapabilityId, Partial<CapValues>>>;

/** PUT /api/v1/admin/ai-limits body (and the editable part of the GET response). ADMIN only. */
export interface AiLimitsInput {
  defaults: LimitDefaults;
  overrides: LimitOverrides;
}
export interface Consumption {
  daily_tokens: number;
  monthly_tokens: number;
  monthly_cost_inr: number;
}
/** GET /api/v1/admin/ai-limits */
export interface AiLimits extends AiLimitsInput {
  /** Current consumption per capability (today for the daily cap, month to date for the others). */
  current: Record<CapabilityId, Consumption>;
}

export const getAiUsage = (from: string, to: string) =>
  apiFetch<AiUsageResponse>(`/admin/ai-usage?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
export const getBilling = () => apiFetch<BillingResponse>('/admin/billing');
export const getAiLimits = () => apiFetch<AiLimits>('/admin/ai-limits');
export const putAiLimits = (body: AiLimitsInput) =>
  apiFetch<AiLimits>('/admin/ai-limits', { method: 'PUT', body: JSON.stringify(body) });

/**
 * R-17 capability state (MOCK-ONLY until S-06 e).
 * GET  /api/v1/admin/ai-capabilities              -> CapabilityState[]  (ADMIN only, 403 otherwise)
 * POST /api/v1/admin/ai-capabilities/{key}/pause  body {comment?} -> CapabilityState  (Active -> Paused; 409 if Blocked)
 * POST /api/v1/admin/ai-capabilities/{key}/resume body {comment?} -> CapabilityState  (Paused or Blocked -> Active; the approve-and-resume call)
 * Blocked is set by the backend when a hard-stop limit fires; only an admin resume clears it.
 */
export type CapabilityRunState = 'active' | 'paused' | 'blocked';
export type FiredLimit = 'daily_token_cap' | 'monthly_token_cap' | 'monthly_cost_cap_inr';
export interface BlockedReason {
  limit: FiredLimit;
  value: number;
  cap: number;
  fired_at: string;
}
export interface CapabilityState {
  key: CapabilityId;
  name: string;
  state: CapabilityRunState;
  blocked_reason?: BlockedReason;
  /** % of the effective cap used (highest of the three caps). */
  cap_used_pct: number;
  last_run_at: string | null;
}

export const getCapabilityStates = () => apiFetch<CapabilityState[]>('/admin/ai-capabilities');
export const changeCapabilityState = (key: CapabilityId, action: 'pause' | 'resume', comment?: string) =>
  apiFetch<CapabilityState>(`/admin/ai-capabilities/${key}/${action}`, {
    method: 'POST',
    body: JSON.stringify(comment ? { comment } : {}),
  });
