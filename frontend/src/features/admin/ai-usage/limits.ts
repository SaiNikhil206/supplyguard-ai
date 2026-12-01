import { CAPABILITIES, type AiLimits, type AiLimitsInput, type CapValues, type CapabilityId, type Enforcement } from './api';

export const CAP_KEYS = ['daily_token_cap', 'monthly_token_cap', 'monthly_cost_cap_inr'] as const satisfies readonly (keyof CapValues)[];
export type CapKey = (typeof CAP_KEYS)[number];

export const CAP_LABEL: Record<CapKey, string> = {
  daily_token_cap: 'Daily token cap',
  monthly_token_cap: 'Monthly token cap',
  monthly_cost_cap_inr: 'Monthly cost cap (₹)',
};

/** Editable form state: every input is a string (empty override = inherit the default). */
export interface LimitsForm {
  defaults: Record<CapKey, string> & { alert_threshold_pct: string; stop_threshold_pct: string };
  enforcement: Enforcement;
  overrides: Record<CapabilityId, Record<CapKey, string>>;
}

export function toForm(v: AiLimitsInput): LimitsForm {
  const s = (n: number | undefined | null) => (n === undefined || n === null ? '' : String(n));
  const overrides = {} as LimitsForm['overrides'];
  for (const c of CAPABILITIES) {
    overrides[c] = {
      daily_token_cap: s(v.overrides[c]?.daily_token_cap),
      monthly_token_cap: s(v.overrides[c]?.monthly_token_cap),
      monthly_cost_cap_inr: s(v.overrides[c]?.monthly_cost_cap_inr),
    };
  }
  return {
    defaults: {
      daily_token_cap: s(v.defaults.daily_token_cap),
      monthly_token_cap: s(v.defaults.monthly_token_cap),
      monthly_cost_cap_inr: s(v.defaults.monthly_cost_cap_inr),
      alert_threshold_pct: s(v.defaults.alert_threshold_pct),
      stop_threshold_pct: s(v.defaults.stop_threshold_pct),
    },
    enforcement: v.defaults.enforcement,
    overrides,
  };
}

/** Errors keyed "defaults.<field>" or "overrides.<capability>.<field>". Empty object = valid. */
export type LimitErrors = Record<string, string>;

/**
 * Pure validation shared by the form and the MSW PUT handler.
 * Rules: caps >= 0 (0 = disabled), stop an integer 1..100, alert > 0 and alert < stop. An absent override is valid (inherits).
 */
export function validateLimits(values: {
  defaults: Record<string, unknown>;
  overrides: Partial<Record<CapabilityId, Partial<Record<CapKey, unknown>>>>;
}): LimitErrors {
  const errors: LimitErrors = {};
  const isPositive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  const isCap = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  for (const k of CAP_KEYS) {
    if (!isCap(values.defaults[k])) errors[`defaults.${k}`] = 'Enter a number, 0 or more (0 disables the cap).';
  }
  const alert = values.defaults.alert_threshold_pct;
  const stop = values.defaults.stop_threshold_pct;
  const stopOk = typeof stop === 'number' && Number.isInteger(stop) && stop >= 1 && stop <= 100;
  if (!stopOk) errors['defaults.stop_threshold_pct'] = 'Enter a whole number from 1 to 100.';
  if (!isPositive(alert)) errors['defaults.alert_threshold_pct'] = 'Enter a percentage greater than 0.';
  else if (stopOk && alert >= (stop as number)) errors['defaults.alert_threshold_pct'] = 'Alert threshold must be below the stop threshold.';
  for (const c of CAPABILITIES) {
    for (const k of CAP_KEYS) {
      const v = values.overrides[c]?.[k];
      if (v !== undefined && v !== null && !isCap(v)) errors[`overrides.${c}.${k}`] = 'Enter 0 or more, or clear to inherit.';
    }
  }
  return errors;
}

/** Validate the string form. Blank defaults and non-numeric text are reported as invalid; blank overrides inherit. */
export function validateForm(form: LimitsForm): LimitErrors {
  const num = (raw: string) => (raw.trim() === '' ? undefined : Number(raw));
  const defaults: Record<string, unknown> = {};
  for (const k of [...CAP_KEYS, 'alert_threshold_pct', 'stop_threshold_pct'] as const) defaults[k] = num(form.defaults[k]);
  const overrides: Partial<Record<CapabilityId, Partial<Record<CapKey, unknown>>>> = {};
  for (const c of CAPABILITIES) {
    const row: Partial<Record<CapKey, unknown>> = {};
    for (const k of CAP_KEYS) row[k] = num(form.overrides[c][k]);
    overrides[c] = row;
  }
  return validateLimits({ defaults, overrides });
}

/** Form -> PUT body. Call only when validateForm() returned no errors. */
export function toInput(form: LimitsForm): AiLimitsInput {
  const overrides: AiLimitsInput['overrides'] = {};
  for (const c of CAPABILITIES) {
    const row: Partial<Record<CapKey, number>> = {};
    for (const k of CAP_KEYS) if (form.overrides[c][k].trim() !== '') row[k] = Number(form.overrides[c][k]);
    if (Object.keys(row).length) overrides[c] = row;
  }
  return {
    defaults: {
      daily_token_cap: Number(form.defaults.daily_token_cap),
      monthly_token_cap: Number(form.defaults.monthly_token_cap),
      monthly_cost_cap_inr: Number(form.defaults.monthly_cost_cap_inr),
      alert_threshold_pct: Number(form.defaults.alert_threshold_pct),
      stop_threshold_pct: Number(form.defaults.stop_threshold_pct),
      enforcement: form.enforcement,
    },
    overrides,
  };
}

export type LimitStatus = 'ok' | 'alert' | 'stop';

/** Status of a consumption against a cap using the alert / stop thresholds (percent of cap). */
export function limitStatus(used: number, cap: number, alertPct: number, stopPct: number): { pct: number; status: LimitStatus } {
  const pct = cap > 0 ? (used / cap) * 100 : 0;
  return { pct, status: pct >= stopPct ? 'stop' : pct >= alertPct ? 'alert' : 'ok' };
}

/** Effective cap for one capability: its override when set, else the tenant default. */
export function effectiveCap(input: AiLimitsInput, capability: CapabilityId, key: CapKey): { value: number; overridden: boolean } {
  const o = input.overrides[capability]?.[key];
  return o !== undefined && o !== null ? { value: o, overridden: true } : { value: input.defaults[key], overridden: false };
}

export const consumptionKey: Record<CapKey, 'daily_tokens' | 'monthly_tokens' | 'monthly_cost_inr'> = {
  daily_token_cap: 'daily_tokens',
  monthly_token_cap: 'monthly_tokens',
  monthly_cost_cap_inr: 'monthly_cost_inr',
};

interface Pressure {
  capability: CapabilityId;
  key: CapKey;
  pct: number;
  status: LimitStatus;
}

/** Every (capability, cap) pair whose consumption is at or above the alert threshold, worst first. Uses SAVED limits. */
export function pressureOf(data: AiLimits): Pressure[] {
  const { alert_threshold_pct: alert, stop_threshold_pct: stop } = data.defaults;
  const out: Pressure[] = [];
  for (const capability of CAPABILITIES) {
    for (const key of CAP_KEYS) {
      const cap = effectiveCap(data, capability, key).value;
      const { pct, status } = limitStatus(data.current[capability][consumptionKey[key]], cap, alert, stop);
      if (status !== 'ok') out.push({ capability, key, pct, status });
    }
  }
  return out.sort((a, b) => b.pct - a.pct);
}

