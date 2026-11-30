import { describe, expect, it } from 'vitest';
import type { RiskCaseListItem, Supplier } from '@/api/types';
import {
  groupSuppliers,
  latestCases,
  pendingApprovalCases,
  pipelineCounts,
  recoveryRate,
  riskLevelCounts,
  severityCounts,
  topSuppliersByExposure,
} from './overviewStats';

const rc = (over: Partial<RiskCaseListItem>): RiskCaseListItem => ({
  id: 'RC-1',
  status: 'ANALYZING',
  severity: 'HIGH',
  supplier_id: 'SUP-1',
  supplier_name: 'Acme',
  event_type: 'FACTORY_OUTAGE',
  title: 't',
  risk_score: 50,
  affected_po_count: 1,
  exposure: { amount: '100.00', currency: 'INR' },
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  ...over,
});

const sup = (over: Partial<Supplier>): Supplier => ({
  id: 'SUP-1',
  name: 'A',
  country: 'IN',
  category: 'Electronics',
  status: 'ACTIVE',
  risk_level: 'LOW',
  open_po_count: 0,
  on_time_delivery_pct: 90,
  ...over,
});

describe('overviewStats', () => {
  it('severityCounts ignores closed cases and keeps all four levels', () => {
    const r = severityCounts([
      rc({ severity: 'CRITICAL' }),
      rc({ severity: 'CRITICAL', status: 'RECOVERED' }),
      rc({ severity: 'LOW' }),
    ]);
    expect(r.map((d) => [d.key, d.value])).toEqual([
      ['CRITICAL', 1],
      ['HIGH', 0],
      ['MEDIUM', 0],
      ['LOW', 1],
    ]);
  });

  it('pipelineCounts counts per status and hides empty off-path states', () => {
    const r = pipelineCounts([rc({ status: 'RECEIVED' }), rc({ status: 'RECEIVED' }), rc({ status: 'REJECTED' })]);
    expect(r.find((d) => d.key === 'RECEIVED')?.value).toBe(2);
    expect(r.find((d) => d.key === 'REJECTED')?.value).toBe(1);
    expect(r.find((d) => d.key === 'CLOSED')).toBeUndefined();
    expect(r.find((d) => d.key === 'EXECUTING')?.value).toBe(0);
    expect(r[0].label).toBe('Received');
  });

  it('topSuppliersByExposure sums open cases per supplier, sorts desc, limits', () => {
    const r = topSuppliersByExposure(
      [
        rc({ supplier_id: 'A', supplier_name: 'Alpha', exposure: { amount: '100', currency: 'INR' } }),
        rc({ supplier_id: 'A', supplier_name: 'Alpha', exposure: { amount: '50', currency: 'INR' } }),
        rc({ supplier_id: 'B', supplier_name: null, exposure: { amount: '120', currency: 'INR' } }),
        rc({ supplier_id: 'C', exposure: { amount: '999', currency: 'INR' }, status: 'CLOSED' }),
        rc({ supplier_id: 'D', exposure: { amount: 'abc', currency: 'INR' } }),
      ],
      2,
    );
    expect(r).toEqual([
      { supplierId: 'A', name: 'Alpha', exposure: 150, currency: 'INR', cases: 2 },
      { supplierId: 'B', name: 'B', exposure: 120, currency: 'INR', cases: 1 },
    ]);
  });

  it('riskLevelCounts and groupSuppliers', () => {
    const s = [
      sup({ risk_level: 'HIGH', category: 'A' }),
      sup({ risk_level: 'HIGH', category: 'A' }),
      sup({ category: 'B' }),
      sup({ category: 'C' }),
      sup({ category: '' }),
    ];
    expect(riskLevelCounts(s).find((d) => d.key === 'HIGH')?.value).toBe(2);
    const g = groupSuppliers(s, 'category', 2);
    expect(g[0]).toMatchObject({ key: 'A', value: 2 });
    expect(g[g.length - 1]).toMatchObject({ key: 'Other', value: 2 });
  });

  it('recoveryRate', () => {
    expect(recoveryRate(25, 75)).toBe(25);
    expect(recoveryRate(0, 0)).toBeNull();
    expect(recoveryRate(NaN, 5)).toBeNull();
  });

  it('pending and latest', () => {
    const cases = [
      rc({ id: 'a', status: 'PENDING_APPROVAL', created_at: '2026-11-02T00:00:00Z' }),
      rc({ id: 'b', status: 'RECOMMENDATION_READY', created_at: '2026-11-03T00:00:00Z' }),
      rc({ id: 'c', status: 'APPROVED', created_at: '2026-11-04T00:00:00Z' }),
    ];
    expect(pendingApprovalCases(cases).map((c) => c.id)).toEqual(['a', 'b']);
    expect(latestCases(cases, 2).map((c) => c.id)).toEqual(['c', 'b']);
  });
});
