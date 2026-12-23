import type { RiskCaseListItem, Severity, TrendPoint } from '@/api/types';

export const hasTrend = (t: TrendPoint[] | undefined) => !!t && t.length > 0;

const SEV_RANK: Record<Severity, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
const CLOSED = new Set(['RECOVERED', 'CLOSED', 'REJECTED']);

/** Top-N open cases, most severe (then highest score) first. */
export function topOpenCases(cases: RiskCaseListItem[], n = 3): RiskCaseListItem[] {
  return cases
    .filter((c) => !CLOSED.has(c.status))
    .sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.risk_score - a.risk_score)
    .slice(0, n);
}

export interface TrendChange {
  up: boolean;
  /** 'pct' = relative change; 'abs' = base too small, show the absolute change instead. */
  kind: 'pct' | 'abs';
  /** Magnitude: percent for 'pct', absolute units for 'abs'. */
  amount: number;
}

/** Base below which a percentage change is misleading (1 -> 4 is not "+300%"). */
export const MIN_DELTA_BASE = 5;

/**
 * Change first -> last of a trend. Relative when the starting value is big enough,
 * absolute when it is tiny, undefined when not computable or unchanged on a tiny base.
 */
export function trendDelta(t: TrendPoint[] | undefined, minBase = MIN_DELTA_BASE): TrendChange | undefined {
  if (!t || t.length < 2) return undefined;
  const first = t[0].value;
  const diff = t[t.length - 1].value - first;
  if (Math.abs(first) < minBase) {
    return diff === 0 ? undefined : { kind: 'abs', up: diff > 0, amount: Math.abs(Math.round(diff)) };
  }
  return { kind: 'pct', up: diff >= 0, amount: Math.abs(Math.round((diff / Math.abs(first)) * 100)) };
}

/** Chip text for a delta: "12%" or "+3" / "-2". */
export function deltaLabel(d: TrendChange): string {
  return d.kind === 'pct' ? `${d.amount}%` : `${d.up ? '+' : '-'}${d.amount}`;
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
