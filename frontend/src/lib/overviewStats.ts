import type { RiskCaseListItem, RiskCaseState, RiskLevel, Severity, Supplier } from '@/api/types';

/** Pure client-side aggregations for the Executive Overview. No I/O; inputs come from existing list endpoints. */

/** Cases in these states no longer need action. */
export const CLOSED_STATES: ReadonlySet<RiskCaseState> = new Set(['RECOVERED', 'CLOSED', 'REJECTED']);
export const isOpenCase = (c: Pick<RiskCaseListItem, 'status'>) => !CLOSED_STATES.has(c.status);

export const SEVERITIES: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const RISK_LEVELS: RiskLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

/** Lifecycle order of CONTRACTS section 7 (happy path first, then terminal/off-path states). */
export const PIPELINE_STAGES: RiskCaseState[] = [
  'RECEIVED',
  'ANALYZING',
  'RECOMMENDATION_READY',
  'PENDING_APPROVAL',
  'APPROVED',
  'EXECUTING',
  'RECOVERED',
  'EXECUTION_FAILED',
  'REJECTED',
  'CLOSED',
];

export const humanize = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

export interface CountDatum<K extends string = string> {
  key: K;
  label: string;
  value: number;
}

export function severityCounts(cases: RiskCaseListItem[]): CountDatum<Severity>[] {
  const open = cases.filter(isOpenCase);
  return SEVERITIES.map((key) => ({ key, label: humanize(key), value: open.filter((c) => c.severity === key).length }));
}

/** One entry per lifecycle state (zero counts kept so the funnel shape is stable); empty off-path states are dropped. */
export function pipelineCounts(cases: RiskCaseListItem[]): CountDatum<RiskCaseState>[] {
  const offPath: RiskCaseState[] = ['EXECUTION_FAILED', 'REJECTED', 'CLOSED'];
  return PIPELINE_STAGES.map((key) => ({
    key,
    label: humanize(key),
    value: cases.filter((c) => c.status === key).length,
  })).filter((d) => !offPath.includes(d.key) || d.value > 0);
}

export interface SupplierExposure {
  supplierId: string;
  name: string;
  exposure: number;
  currency: string;
  cases: number;
}

/** Top-N suppliers by summed exposure of their OPEN risk cases (no per-supplier exposure endpoint exists). */
export function topSuppliersByExposure(cases: RiskCaseListItem[], n = 5): SupplierExposure[] {
  const by = new Map<string, SupplierExposure>();
  for (const c of cases.filter(isOpenCase)) {
    const amount = Number(c.exposure.amount);
    if (!Number.isFinite(amount)) continue;
    const cur = by.get(c.supplier_id);
    if (cur) {
      cur.exposure += amount;
      cur.cases += 1;
    } else {
      by.set(c.supplier_id, {
        supplierId: c.supplier_id,
        name: c.supplier_name ?? c.supplier_id,
        exposure: amount,
        currency: c.exposure.currency,
        cases: 1,
      });
    }
  }
  return [...by.values()].sort((a, b) => b.exposure - a.exposure).slice(0, n);
}

export function riskLevelCounts(suppliers: Supplier[]): CountDatum<RiskLevel>[] {
  return RISK_LEVELS.map((key) => ({ key, label: humanize(key), value: suppliers.filter((s) => s.risk_level === key).length }));
}

/** Count suppliers by a text field (category / country), largest first, tail folded into "Other". */
export function groupSuppliers(suppliers: Supplier[], field: 'category' | 'country', max = 6): CountDatum[] {
  const m = new Map<string, number>();
  for (const s of suppliers) {
    const k = (s[field] || '').trim() || 'Unknown';
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  const sorted = [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const head = sorted.slice(0, max).map(([key, value]) => ({ key, label: key, value }));
  const rest = sorted.slice(max).reduce((n, [, v]) => n + v, 0);
  return rest > 0 ? [...head, { key: 'Other', label: 'Other', value: rest }] : head;
}

/** recovered / (recovered + still exposed), 0-100, or null when both are zero / not numeric. */
export function recoveryRate(recovered: number, exposure: number): number | null {
  if (!Number.isFinite(recovered) || !Number.isFinite(exposure)) return null;
  const total = recovered + exposure;
  return total > 0 ? Math.round((recovered / total) * 100) : null;
}

export const pendingApprovalCases = (cases: RiskCaseListItem[]) =>
  cases.filter((c) => c.status === 'PENDING_APPROVAL' || c.status === 'RECOMMENDATION_READY');

/** Newest first by created_at. */
export function latestCases(cases: RiskCaseListItem[], n = 6): RiskCaseListItem[] {
  return [...cases].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, n);
}
