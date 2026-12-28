import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { submitDecision } from '@/api/approvals';
import { getDashboardSummary, getRiskCase, listRiskCases } from '@/api/endpoints';
import { loginAs } from '@/test/loginAs';
import { setExecutionDelay } from '@/mocks/approvals';
import { auditEvents } from '@/mocks/admin/audit';
import { PENDING_APPROVAL_DELAY_MS, addSimulatedCase, riskCaseDetail } from '@/mocks/fixtures';
import { SCENARIOS } from '@/mocks/scenarios';
import { RC45_CORRELATION_ID } from '@/mocks/admin/audit';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  setExecutionDelay(100);
});
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const status = (id: string) => riskCaseDetail(id)!.status;

describe('simulated case progression (demo mode)', () => {
  it('moves RECEIVED -> ANALYZING -> RECOMMENDATION_READY -> PENDING_APPROVAL with PO, analysis and ranked options', async () => {
    const { caseId } = addSimulatedCase(SCENARIOS[0]);
    expect(status(caseId)).toBe('RECEIVED');
    await tick(1600);
    expect(status(caseId)).toBe('ANALYZING');
    await tick(1500);
    expect(status(caseId)).toBe('RECOMMENDATION_READY');
    await tick(PENDING_APPROVAL_DELAY_MS - 3100 + 100);
    const d = riskCaseDetail(caseId)!;
    expect(d.status).toBe('PENDING_APPROVAL');
    expect(d.affected_pos).toHaveLength(SCENARIOS[0].affected_po_count);
    expect(d.affected_po_count).toBe(SCENARIOS[0].affected_po_count);
    expect(d.analysis).toMatchObject({ risk_case_id: caseId });
    expect(d.analysis!.facts.length).toBeGreaterThan(0);
    expect(d.analysis!.estimates.length).toBeGreaterThan(0);
    expect(d.analysis!.assumptions.length).toBeGreaterThan(0);
    expect(d.analysis!.missing_data.length).toBeGreaterThan(0);
    expect(d.recommendations.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(d.timeline.map((t) => t.detail).filter(Boolean)).toEqual([
      'RECEIVED -> ANALYZING',
      'ANALYZING -> RECOMMENDATION_READY',
      'RECOMMENDATION_READY -> PENDING_APPROVAL',
    ]);
  });

  it('the mock refuses a decision before the case reaches PENDING_APPROVAL', async () => {
    await loginAs('manager');
    const { caseId } = addSimulatedCase(SCENARIOS[0]);
    await tick(3200);
    expect(status(caseId)).toBe('RECOMMENDATION_READY');
    const [rec] = riskCaseDetail(caseId)!.recommendations;
    await expect(submitDecision(rec.id, { decision: 'APPROVE', comments: '' })).rejects.toMatchObject({ status: 409 });
  });

  it('every non-empty scenario has affected POs summing to its exposure', async () => {
    for (const sc of SCENARIOS) {
      const { caseId } = addSimulatedCase(sc);
      await tick(4100);
      const d = riskCaseDetail(caseId)!;
      expect(d.affected_pos).toHaveLength(sc.affected_po_count);
      const total = d.affected_pos.reduce((a, p) => a + Number(p.value.amount), 0);
      expect(total.toFixed(2)).toBe(sc.exposure);
    }
  });

  it('scenario 4 (no alternate supplier) ends with no approvable option and never reaches PENDING_APPROVAL', async () => {
    const sc = SCENARIOS.find((s) => s.name === 'tc05_no_alternates')!;
    const { caseId } = addSimulatedCase(sc);
    await tick(6000);
    const d = riskCaseDetail(caseId)!;
    expect(d.status).toBe('RECOMMENDATION_READY');
    expect(d.recommendations).toHaveLength(0);
    expect(d.no_viable_option_reason).toMatch(/no validated alternate/i);
    expect(d.analysis!.missing_data.length).toBeGreaterThan(0);
  });

  it('each case gets its own correlation id, distinct from RC-000045, and its own audit trace', async () => {
    const a = addSimulatedCase(SCENARIOS[0]);
    const b = addSimulatedCase(SCENARIOS[1]);
    await tick(4100);
    const ca = riskCaseDetail(a.caseId)!.event.correlation_id;
    const cb = riskCaseDetail(b.caseId)!.event.correlation_id;
    expect(new Set([ca, cb, RC45_CORRELATION_ID]).size).toBe(3);
    const rows = auditEvents.filter((e) => e.correlation_id === ca);
    expect(rows.map((r) => r.action)).toEqual(
      expect.arrayContaining(['event.received', 'risk_case.created', 'analysis.recorded', 'risk_case.status_changed']),
    );
    expect(rows.every((r) => r.entity_id === a.caseId || r.entity_id.startsWith('EVT-'))).toBe(true);
  });

  it('manager can approve the simulated case: Executing -> Succeeded -> Recovered', async () => {
    await loginAs('manager');
    const { caseId } = addSimulatedCase(SCENARIOS[0]);
    await tick(4100);
    const rec = (await getRiskCase(caseId)).recommendations[0];
    const res = await submitDecision(rec.id, { decision: 'APPROVE', comments: '' });
    expect(res.case_status).toBe('EXECUTING');
    await tick(300);
    const after = await getRiskCase(caseId);
    expect(after.status).toBe('RECOVERED');
    expect(after.executions[0].status).toBe('SUCCEEDED');
    expect(after.approvals).toHaveLength(1);
  });
});

describe('mock dashboard summary', () => {
  const OPEN = (s: string) => !['RECOVERED', 'CLOSED', 'REJECTED'].includes(s);

  it('agrees with the case list after a decision and a simulated disruption', async () => {
    await loginAs('manager');
    const listed = async () => (await listRiskCases({ page_size: 100 })).results.filter((c) => OPEN(c.status)).length;
    const before = await getDashboardSummary();
    expect(before.open_cases).toBe(await listed());

    addSimulatedCase(SCENARIOS[0]);
    const added = await getDashboardSummary();
    expect(added.open_cases).toBe(before.open_cases + 1);
    expect(added.open_cases).toBe(await listed());
    expect(Number(added.exposure.amount)).toBeGreaterThan(Number(before.exposure.amount));
    expect(added.cases_trend[29].value).toBeGreaterThan(0);

    // One rejection keeps the case open; it closes with the last option that can still be decided.
    for (const id of ['REC-000101', 'REC-000102', 'REC-000103', 'REC-000105']) {
      await submitDecision(id, { decision: 'REJECT', comments: 'Not this one' });
    }
    const decided = await getDashboardSummary();
    expect(decided.open_cases).toBe(added.open_cases - 1);
    expect(decided.open_cases).toBe(await listed());
  });
});
