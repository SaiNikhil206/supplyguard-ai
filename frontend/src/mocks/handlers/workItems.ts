/**
 * PROPOSED mock of `GET /me/work-items` (FR-10, R-24; API_CONTRACT_CHANGES.md section H).
 * Mirrors backend/apps/portal/work_items.py. Items are derived from the other mocks' state, so a
 * decision made in the app removes its item. RISK_ALERT yields nothing (no alert model yet).
 */
import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ErrorCode, Severity } from '@/api/types';
import { WORK_KINDS, type WorkItem, type WorkKind } from '@/features/mywork/api';
import { DOC_LABEL } from '@/features/lifecycle/logic';
import { currentCases } from '../approvals';
import type { MockUser } from '../fixtures';
import { lifecycleWorkSources, MOCK_TODAY } from './lifecycle';

type Ctx = { request: Request; user: MockUser; url: URL };
type Deps = {
  protectedRoute: (fn: (ctx: Ctx) => Response) => Parameters<typeof http.get>[1];
  errorResponse: (status: number, code: ErrorCode, message: string, request: Request, details?: Record<string, unknown>) => Response;
};

const DAY = 86_400_000;
const WINDOW_DAYS = 30;
const RANK: Record<Severity, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

const midnight = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');

type Fields = Pick<WorkItem, 'title' | 'waiting_since' | 'route'> & Partial<Pick<WorkItem, 'severity' | 'due_at'>>;

const item = (kind: WorkKind, entity_type: string, entity_id: string, fields: Fields): WorkItem => ({
  id: `${kind}:${entity_id}`,
  kind,
  entity_type,
  entity_id,
  severity: null,
  due_at: null,
  ...fields,
});

export function buildWorkItems(user: MockUser): WorkItem[] {
  const { documents, stageRequests, suppliers } = lifecycleWorkSources();
  const today = Date.parse(`${MOCK_TODAY}T00:00:00Z`);
  const offboarded = new Set(suppliers.filter((s) => s.stage === 'OFFBOARDED').map((s) => s.id));
  const items: WorkItem[] = [];

  for (const d of documents) {
    if (!d.expires_on || offboarded.has(d.supplier_id)) continue;
    const expires = Date.parse(`${d.expires_on}T00:00:00Z`);
    if (expires > today + WINDOW_DAYS * DAY) continue;
    const expired = expires < today;
    items.push(
      item(expired ? 'DOCUMENT_EXPIRED' : 'DOCUMENT_EXPIRING', 'SupplierDocument', d.id, {
        title: `${DOC_LABEL[d.type]} for ${d.supplier_name} ${expired ? 'expired' : 'expires'} on ${d.expires_on}`,
        due_at: midnight(expires),
        waiting_since: midnight(expired ? expires + DAY : expires - WINDOW_DAYS * DAY),
        route: '/lifecycle?tab=documents',
      }),
    );
  }

  if (user.role === 'ADMIN' || user.role === 'PROCUREMENT_MANAGER') {
    for (const c of currentCases()) {
      const kind = c.status === 'PENDING_APPROVAL' ? 'CASE_NEEDS_APPROVAL' : c.status === 'EXECUTION_FAILED' ? 'EXECUTION_FAILED' : null;
      if (!kind) continue;
      items.push(
        item(kind, 'RiskCase', c.id, {
          title: `${kind === 'CASE_NEEDS_APPROVAL' ? 'Approval needed' : 'Execution failed'}: ${c.title}`,
          severity: c.severity,
          waiting_since: c.updated_at,
          route: `/risk/${c.id}`,
        }),
      );
    }
    for (const r of stageRequests) {
      if (r.status !== 'PENDING' || r.requested_by === user.id) continue;
      const stage = r.to_stage.charAt(0) + r.to_stage.slice(1).toLowerCase();
      items.push(
        item('STAGE_REQUEST', 'StageRequest', r.id, {
          title: `Stage request: ${r.supplier_name} to ${stage}`,
          waiting_since: r.requested_at,
          route: '/lifecycle?tab=approvals',
        }),
      );
    }
  }

  const rank = (i: WorkItem) => (i.severity ? RANK[i.severity] : 4);
  return items.sort(
    (a, b) =>
      WORK_KINDS.indexOf(a.kind) - WORK_KINDS.indexOf(b.kind) ||
      rank(a) - rank(b) ||
      Date.parse(a.waiting_since) - Date.parse(b.waiting_since) ||
      a.id.localeCompare(b.id),
  );
}

export function createWorkItemHandlers({ protectedRoute, errorResponse }: Deps): HttpHandler[] {
  return [
    http.get(
      '*/api/v1/me/work-items',
      protectedRoute(({ user, url, request }) => {
        const kinds = url.searchParams.getAll('kind');
        if (kinds.some((k) => !(WORK_KINDS as readonly string[]).includes(k))) {
          return errorResponse(400, 'VALIDATION_ERROR', 'Invalid filter value.', request, {
            kind: [`Must be one of: ${WORK_KINDS.join(', ')}.`],
          });
        }
        const all = buildWorkItems(user);
        const counts = Object.fromEntries(WORK_KINDS.map((k) => [k, all.filter((i) => i.kind === k).length]));
        const filtered = kinds.length ? all.filter((i) => kinds.includes(i.kind)) : all;
        const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
        const size = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size')) || 25));
        const start = (page - 1) * size;
        if (page > 1 && start >= filtered.length) return errorResponse(404, 'NOT_FOUND', 'Invalid page.', request);
        const link = (n: number) => {
          const u = new URL(url);
          u.searchParams.set('page', String(n));
          return u.toString();
        };
        return HttpResponse.json({
          count: filtered.length,
          next: start + size < filtered.length ? link(page + 1) : null,
          previous: page > 1 ? link(page - 1) : null,
          results: filtered.slice(start, start + size),
          counts_by_kind: counts,
        });
      }),
    ),
  ];
}
