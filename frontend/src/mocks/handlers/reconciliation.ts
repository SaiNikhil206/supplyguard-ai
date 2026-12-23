import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ErrorCode } from '@/api/types';
import { DRIFT_KINDS, type DriftItem, type DriftKind, type ReconciliationRun } from '@/features/reconciliation/api';
import type { MockUser } from '../fixtures';

/**
 * R-28 mocks: reconciliation report (contract change L, PROPOSED). Deterministic.
 *   GET  /executions/reconciliation?from&to&kind&page&page_size  (+ extra `status`) -> { run, count, next, previous, results }
 *   POST /executions/reconciliation/run -> 202 { run } | 409 CONFLICT while a run is in flight
 * ADMIN / PROCUREMENT_MANAGER only (403 otherwise, 401 without a valid token).
 * Extras beyond the proposed contract: item `status`, run `drift_by_kind`, the `status` query filter.
 */
const API = '*/api/v1';
const DEFAULT_PAGE_SIZE = 25;

type Resolver = (ctx: {
  request: Request;
  params: Record<string, string | readonly string[] | undefined>;
}) => Response | Promise<Response>;
interface Ctx {
  request: Request;
  params: Record<string, string | readonly string[] | undefined>;
  user: MockUser;
  url: URL;
}
interface Deps {
  protectedRoute: (fn: (ctx: Ctx) => Response | Promise<Response>) => Resolver;
  errorResponse: (status: number, code: ErrorCode, message: string, request: Request, details?: Record<string, unknown>) => Response;
}

const RAW: DriftItem[] = [
  { execution_id: 'EXE-000040', case_id: 'RC-000045', po_id: 'PO-0977', kind: 'CHANGED_AFTER_WRITE', expected: { qty: 500 }, actual: { qty: 480 }, detected_at: '2026-11-29T02:00:21Z', status: 'RESOLVED' },
  { execution_id: 'EXE-000042', case_id: 'RC-000042', po_id: 'PO-0981', kind: 'MISSING', expected: { po_id: 'PO-0981-R', qty: 120 }, actual: null, detected_at: '2026-11-30T02:00:09Z', status: 'RESOLVED' },
  { execution_id: 'EXE-000044', case_id: 'RC-000043', po_id: 'PO-1001', kind: 'PARTIAL', expected: { supplier_id: 'SUP-1003', qty: 400 }, actual: { supplier_id: 'SUP-1001', qty: 250 }, detected_at: '2026-12-03T02:00:12Z', status: 'OPEN' },
  { execution_id: 'EXE-000043', case_id: 'RC-000043', po_id: 'PO-1002', kind: 'CHANGED_AFTER_WRITE', expected: { expected_date: '2026-12-07' }, actual: { expected_date: '2026-12-12' }, detected_at: '2026-12-03T02:00:14Z', status: 'OPEN' },
  { execution_id: 'EXE-000045', case_id: 'RC-000043', po_id: 'PO-1003', kind: 'MISSING', expected: { po_id: 'PO-1003-R', supplier_id: 'SUP-1003', qty: 300 }, actual: null, detected_at: '2026-12-03T02:00:15Z', status: 'OPEN' },
];
const ITEMS = [...RAW].sort((a, b) => b.detected_at.localeCompare(a.detected_at));

const driftByKind = () => {
  const out = { MISSING: 0, PARTIAL: 0, CHANGED_AFTER_WRITE: 0 } as Record<DriftKind, number>;
  for (const i of ITEMS) if (i.status === 'OPEN') out[i.kind] += 1;
  return out;
};

const baseRun = (): ReconciliationRun => ({
  id: 'REC-RUN-000012',
  started_at: '2026-12-03T02:00:00Z',
  finished_at: '2026-12-03T02:00:41Z',
  trigger: 'SCHEDULED',
  checked_count: 38,
  drift_count: ITEMS.filter((i) => i.status === 'OPEN').length,
  drift_by_kind: driftByKind(),
  status: 'COMPLETED',
});

let run = baseRun();
/** A started run is reported RUNNING on one GET, then completes (deterministic, no timers). */
let runningServed = false;

export function resetReconciliationMock() {
  run = baseRun();
  runningServed = false;
}

const bound = (raw: string | null) => (raw ? Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00Z` : raw) : null);

export function createReconciliationHandlers({ protectedRoute, errorResponse }: Deps): HttpHandler[] {
  const allowed = (ctx: Ctx) => (ctx.user.role === 'ADMIN' || ctx.user.role === 'PROCUREMENT_MANAGER' ? null : errorResponse(403, 'FORBIDDEN', 'Only admins and procurement managers can view reconciliation.', ctx.request));

  return [
    http.get(
      `${API}/executions/reconciliation`,
      protectedRoute((ctx) => {
        const denied = allowed(ctx);
        if (denied) return denied;
        const q = ctx.url.searchParams;
        const kind = q.get('kind');
        const status = q.get('status');
        const from = bound(q.get('from'));
        const to = bound(q.get('to'));
        const details: Record<string, string[]> = {};
        if (kind && !(DRIFT_KINDS as string[]).includes(kind)) details.kind = [`"${kind}" is not a valid choice.`];
        if (status && status !== 'OPEN' && status !== 'RESOLVED') details.status = [`"${status}" is not a valid choice.`];
        if (from !== null && Number.isNaN(from)) details.from = ['Enter a valid date.'];
        if (to !== null && Number.isNaN(to)) details.to = ['Enter a valid date.'];
        if (Object.keys(details).length) return errorResponse(400, 'VALIDATION_ERROR', 'Invalid filter value.', ctx.request, details);

        if (run.status === 'RUNNING') {
          if (runningServed) {
            const now = new Date().toISOString();
            run = { ...run, status: 'COMPLETED', finished_at: now };
            runningServed = false;
          } else {
            runningServed = true;
          }
        }

        const filtered = ITEMS.filter((i) => {
          const t = Date.parse(i.detected_at);
          return (!kind || i.kind === kind) && (!status || i.status === status) && (from === null || t >= from) && (to === null || t < to);
        });
        const page = Math.max(1, Number(q.get('page')) || 1);
        const size = Math.min(100, Math.max(1, Number(q.get('page_size')) || DEFAULT_PAGE_SIZE));
        const start = (page - 1) * size;
        if (page > 1 && start >= filtered.length) return errorResponse(404, 'NOT_FOUND', 'Invalid page.', ctx.request);
        const link = (p: number) => {
          const u = new URL(ctx.url);
          u.searchParams.set('page', String(p));
          return u.toString();
        };
        return HttpResponse.json({
          run,
          count: filtered.length,
          next: start + size < filtered.length ? link(page + 1) : null,
          previous: page > 1 ? link(page - 1) : null,
          results: filtered.slice(start, start + size),
        });
      }),
    ),
    http.post(
      `${API}/executions/reconciliation/run`,
      protectedRoute((ctx) => {
        const denied = allowed(ctx);
        if (denied) return denied;
        if (run.status === 'RUNNING') {
          return errorResponse(409, 'CONFLICT', 'A reconciliation run is already in progress.', ctx.request);
        }
        run = { ...baseRun(), id: 'REC-RUN-000013', started_at: new Date().toISOString(), finished_at: null, trigger: 'ON_DEMAND', status: 'RUNNING' };
        runningServed = false;
        return HttpResponse.json({ run }, { status: 202 });
      }),
    ),
  ];
}
