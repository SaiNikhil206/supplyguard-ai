import { http, HttpResponse, type HttpHandler } from 'msw';
import type { DriftItem, ReconciliationRun } from '@/features/reconciliation/api';

/** R-28 mocks: reconciliation report (contract change L, PROPOSED). Deterministic; ADMIN / PROCUREMENT_MANAGER only. */
const API = '*/api/v1';

function roleOf(request: Request): string | null {
  const h = request.headers.get('Authorization') ?? '';
  const parts = h.startsWith('Bearer ') ? h.slice(7).split('.') : [];
  if (parts.length !== 3) return null;
  try {
    const p = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4))) as { role: string }).role;
  } catch {
    return null;
  }
}

function forbidden(request: Request) {
  const cid = request.headers.get('X-Correlation-ID') ?? crypto.randomUUID();
  return HttpResponse.json(
    { error: { code: 'FORBIDDEN', message: 'Only admins and procurement managers can view reconciliation.', details: {}, correlation_id: cid } },
    { status: 403, headers: { 'X-Correlation-ID': cid } },
  );
}

const ITEMS: DriftItem[] = [
  { execution_id: 'EXE-000044', case_id: 'RC-000043', po_id: 'PO-1001', kind: 'PARTIAL', expected: { supplier_id: 'SUP-1003', qty: 400 }, actual: { supplier_id: 'SUP-1001', qty: 250 }, detected_at: '2026-12-03T02:00:12Z', status: 'OPEN' },
  { execution_id: 'EXE-000043', case_id: 'RC-000043', po_id: 'PO-1002', kind: 'CHANGED_AFTER_WRITE', expected: { expected_date: '2026-12-07' }, actual: { expected_date: '2026-12-12' }, detected_at: '2026-12-03T02:00:14Z', status: 'OPEN' },
  { execution_id: 'EXE-000045', case_id: 'RC-000043', po_id: 'PO-1003', kind: 'MISSING', expected: { po_id: 'PO-1003-R', supplier_id: 'SUP-1003', qty: 300 }, actual: null, detected_at: '2026-12-03T02:00:15Z', status: 'OPEN' },
  { execution_id: 'EXE-000042', case_id: 'RC-000042', po_id: 'PO-0981', kind: 'MISSING', expected: { po_id: 'PO-0981-R', qty: 120 }, actual: null, detected_at: '2026-11-30T02:00:09Z', status: 'RESOLVED' },
  { execution_id: 'EXE-000040', case_id: 'RC-000045', po_id: 'PO-0977', kind: 'CHANGED_AFTER_WRITE', expected: { qty: 500 }, actual: { qty: 480 }, detected_at: '2026-11-29T02:00:21Z', status: 'RESOLVED' },
];

const baseRun = (): ReconciliationRun => ({
  id: 'REC-RUN-000012',
  started_at: '2026-12-03T02:00:00Z',
  finished_at: '2026-12-03T02:00:41Z',
  trigger: 'SCHEDULED',
  checked_count: 38,
  drift_count: ITEMS.filter((i) => i.status === 'OPEN').length,
  status: 'COMPLETED',
});

let run = baseRun();
export function resetReconciliationMock() {
  run = baseRun();
}

export const reconciliationHandlers: HttpHandler[] = [
  http.get(`${API}/executions/reconciliation`, ({ request }) => {
    const role = roleOf(request);
    if (role !== 'ADMIN' && role !== 'PROCUREMENT_MANAGER') return forbidden(request);
    return HttpResponse.json({ run, items: ITEMS });
  }),
  http.post(`${API}/executions/reconciliation/run`, ({ request }) => {
    const role = roleOf(request);
    if (role !== 'ADMIN' && role !== 'PROCUREMENT_MANAGER') return forbidden(request);
    const now = new Date().toISOString();
    run = { ...baseRun(), id: 'REC-RUN-000013', started_at: now, finished_at: now, trigger: 'ON_DEMAND' };
    return HttpResponse.json({ run }, { status: 202 });
  }),
];
