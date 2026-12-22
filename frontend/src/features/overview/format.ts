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

/** Sum of a daily series. Each point counts the cases created that day; it is not a running total. */
export const totalOf = (t: TrendPoint[]) => t.reduce((n, p) => n + p.value, 0);

export function greeting(d = new Date()): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
