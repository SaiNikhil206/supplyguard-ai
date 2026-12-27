/**
 * MSW handlers for Supplier Lifecycle Management (R-15). PROVISIONAL shapes until S-06 g.
 * Deterministic synthetic data; "today" is fixed at 2026-12-02 so document statuses never drift.
 * Offboardings are stateful (reset with `resetLifecycleMock()`).
 */
import { http, HttpResponse, type HttpHandler } from 'msw';
import { suppliers as baseSuppliers, users } from '../fixtures';
import { documentCheck, failingDocuments, nextStageFor } from '@/features/lifecycle/logic';
import {
  CHECKLIST_KEYS,
  type ChecklistKey,
  type DocumentStatus,
  type DocumentType,
  type LifecycleStage,
  type LifecycleSupplier,
  type Offboarding,
  type Scorecard,
  type StageRequest,
  type SupplierDocument,
} from '@/features/lifecycle/types';

const API = '*/api/v1';
export const MOCK_TODAY = '2026-12-02';

const CHECKLIST_LABELS: Record<ChecklistKey, string> = {
  OPEN_POS_CLOSED: 'Open purchase orders closed',
  FINAL_PAYMENT: 'Final payment made',
  ACCESS_REVOKED: 'System access revoked',
  DOCUMENTS_ARCHIVED: 'Documents archived',
  ERP_VENDOR_BLOCKED: 'ERP vendor blocked',
};

function err(status: number, code: string, message: string, request: Request, details: Record<string, unknown> = {}) {
  const cid = request.headers.get('X-Correlation-ID') ?? crypto.randomUUID();
  return HttpResponse.json({ error: { code, message, details, correlation_id: cid } }, { status, headers: { 'X-Correlation-ID': cid } });
}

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

function userOf(request: Request): { id: string; name: string } | null {
  const h = request.headers.get('Authorization') ?? '';
  const parts = h.startsWith('Bearer ') ? h.slice(7).split('.') : [];
  if (parts.length !== 3) return null;
  try {
    const p = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const id = (JSON.parse(atob(p + '='.repeat((4 - (p.length % 4)) % 4))) as { user_id: string }).user_id;
    const u = users.find((x) => x.id === id);
    return u ? { id: u.id, name: u.full_name } : null;
  } catch {
    return null;
  }
}

const isDecider = (role: string | null) => role === 'ADMIN' || role === 'PROCUREMENT_MANAGER';

/** Audit trail of stage requests and decisions (mock stand-in for the backend audit rows). */
export interface LifecycleAuditRow {
  action: 'lifecycle.stage.requested' | 'lifecycle.stage.changed' | 'lifecycle.stage.rejected';
  request_id: string;
  supplier_id: string;
  actor: string;
  at: string;
  detail: string;
}
export let lifecycleAudit: LifecycleAuditRow[] = [];

// ---- suppliers ----
type Base = Omit<LifecycleSupplier, 'score'>;
const OWNERS = ['Pranav Procurement', 'Asha Admin', 'Meera Nair', 'Dev Kapoor'];

const STAGE_OF: Record<string, LifecycleStage> = {
  'SUP-1007': 'UNDER_REVIEW',
  'SUP-1008': 'UNDER_REVIEW',
  'SUP-1009': 'OFFBOARDING',
  'SUP-1012': 'OFFBOARDED',
};

const EXTRA: Omit<Base, 'owner'>[] = [
  { id: 'SUP-1013', name: 'Kolkata Packaging Works', category: 'Packaging', country: 'IN', stage: 'PROSPECT', days_in_stage: 6 },
  { id: 'SUP-1014', name: 'Ho Chi Minh Plastics', category: 'Plastics', country: 'VN', stage: 'ONBOARDING', days_in_stage: 12 },
  { id: 'SUP-1015', name: 'Berlin Sensorik AG', category: 'Electronics', country: 'DE', stage: 'QUALIFICATION', days_in_stage: 21 },
  { id: 'SUP-1016', name: 'Pune Coatings Ltd', category: 'Raw Materials', country: 'IN', stage: 'ONBOARDING', days_in_stage: 4 },
  { id: 'SUP-1017', name: 'Istanbul Fasteners', category: 'Fasteners', country: 'TR', stage: 'PROSPECT', days_in_stage: 15 },
];

function buildSuppliers(): LifecycleSupplier[] {
  const base: Base[] = baseSuppliers.map((s, i) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    country: s.country,
    stage: STAGE_OF[s.id] ?? 'ACTIVE',
    days_in_stage: 20 + ((i * 37) % 340),
    owner: OWNERS[i % OWNERS.length],
  }));
  const extra = EXTRA.map((s, i) => ({ ...s, owner: OWNERS[(i + 1) % OWNERS.length] }));
  return [...base, ...extra].map((s, i) => {
    const withScore: LifecycleSupplier = { ...s, score: null };
    if (s.stage !== 'PROSPECT' && s.stage !== 'ONBOARDING') withScore.score = buildScorecard(withScore, i).overall_score;
    return withScore;
  });
}

// ---- documents ----
const DOC_TYPES: DocumentType[] = ['ISO_9001', 'INSURANCE', 'TAX_CERT', 'NDA', 'ESG'];

function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

const CLEAN_DOCS = ['SUP-1015', 'SUP-1016'];

function buildDocuments(list: LifecycleSupplier[]): SupplierDocument[] {
  const docs: SupplierDocument[] = [];
  list.forEach((s, si) => {
    if (s.stage === 'PROSPECT' || s.stage === 'OFFBOARDED') return;
    DOC_TYPES.forEach((type, ti) => {
      // Deterministic spread: offset in days from today, -40 .. +400.
      const offset = ((si * 53 + ti * 91) % 440) - 40;
      let status: DocumentStatus;
      let expires_on: string | null = addDays(MOCK_TODAY, offset);
      if ((si + ti) % 11 === 0 && s.stage !== 'ACTIVE') {
        status = 'MISSING';
        expires_on = null;
      } else if (offset < 0) status = 'EXPIRED';
      else if (offset <= 30) status = 'EXPIRING';
      else status = 'VALID';
      // Demo guarantees for the stage-request flow: 1015/1016 hold clean documents, 1014 does not.
      if (CLEAN_DOCS.includes(s.id)) {
        status = 'VALID';
        expires_on = addDays(MOCK_TODAY, 180 + ti * 30);
      } else if (s.id === 'SUP-1014' && type === 'ISO_9001') {
        status = 'EXPIRED';
        expires_on = addDays(MOCK_TODAY, -12);
      } else if (s.id === 'SUP-1014' && type === 'INSURANCE') {
        status = 'MISSING';
        expires_on = null;
      }
      docs.push({ id: `DOC-${s.id.slice(4)}-${type}`, supplier_id: s.id, supplier_name: s.name, type, status, expires_on });
    });
  });
  return docs;
}

// ---- scorecards ----
const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

export function buildScorecard(s: LifecycleSupplier, index: number): Scorecard {
  const baseOtd = 98 - ((index * 7) % 22);
  const trend = MONTHS.map((month, m) => ({
    month,
    on_time_pct: Math.min(100, Math.max(60, baseOtd + ((m * 3 + index) % 5) - 2)),
    quality_pct: Math.min(100, 99.6 - ((index * 3) % 8) + ((m + index) % 3) * 0.2),
    cost_variance_pct: Math.round((((index + m) % 7) - 2) * 0.8 * 10) / 10,
    responsiveness_hours: 4 + ((index * 5 + m * 3) % 20),
  }));
  const last = trend[trend.length - 1];
  const overall = Math.round(last.on_time_pct * 0.4 + last.quality_pct * 0.35 + (100 - Math.abs(last.cost_variance_pct) * 4) * 0.15 + (100 - last.responsiveness_hours) * 0.1);
  return {
    supplier_id: s.id,
    supplier_name: s.name,
    grade: overall >= 92 ? 'A' : overall >= 85 ? 'B' : overall >= 75 ? 'C' : 'D',
    overall_score: overall,
    on_time_pct: last.on_time_pct,
    quality_ppm: Math.round((100 - last.quality_pct) * 10_000),
    quality_acceptance_pct: Math.round(last.quality_pct * 10) / 10,
    cost_variance_pct: last.cost_variance_pct,
    responsiveness_hours: last.responsiveness_hours,
    trend,
  };
}

// ---- state ----
let lifecycleSuppliers: LifecycleSupplier[] = [];
let offboardings: Offboarding[] = [];
let documents: SupplierDocument[] = [];
let seq = 0;
let stageRequests: StageRequest[] = [];
let srqSeq = 0;

const checklistOf = (done: ChecklistKey[]) => CHECKLIST_KEYS.map((key) => ({ key, label: CHECKLIST_LABELS[key], done: done.includes(key) }));

export function resetLifecycleMock() {
  lifecycleSuppliers = buildSuppliers();
  documents = buildDocuments(lifecycleSuppliers);
  seq = 2;
  stageRequests = [];
  srqSeq = 0;
  lifecycleAudit = [];
  offboardings = [
    {
      id: 'OFB-1',
      supplier_id: 'SUP-1009',
      supplier_name: 'Lagos Logistics Co',
      reason: 'Repeated late deliveries and unresolved quality escalations',
      status: 'IN_PROGRESS',
      target_date: '2026-12-31',
      started_on: '2026-11-18',
      checklist: checklistOf(['OPEN_POS_CLOSED', 'ACCESS_REVOKED']),
    },
    {
      id: 'OFB-2',
      supplier_id: 'SUP-1012',
      supplier_name: 'Dhaka Fasteners',
      reason: 'Category consolidated to a single fastener supplier',
      status: 'COMPLETED',
      target_date: '2026-10-31',
      started_on: '2026-09-15',
      checklist: checklistOf([...CHECKLIST_KEYS]),
    },
  ];
}
resetLifecycleMock();

/** Read-only view of the mock state for the My work inbox mock (R-24). */
export const lifecycleWorkSources = () => ({ documents, stageRequests, suppliers: lifecycleSuppliers });

export const lifecycleHandlers: HttpHandler[] = [
  http.get(`${API}/lifecycle/suppliers`, () => HttpResponse.json({ results: lifecycleSuppliers })),
  http.get(`${API}/lifecycle/documents`, () => HttpResponse.json({ results: documents })),
  http.get(`${API}/lifecycle/scorecards/:supplierId`, ({ params, request }) => {
    const idx = lifecycleSuppliers.findIndex((s) => s.id === params.supplierId);
    if (idx < 0) return err(404, 'NOT_FOUND', 'Supplier not found.', request);
    return HttpResponse.json(buildScorecard(lifecycleSuppliers[idx], idx));
  }),
  http.get(`${API}/lifecycle/offboardings`, () => HttpResponse.json({ results: offboardings })),
  http.post(`${API}/lifecycle/offboardings`, async ({ request }) => {
    const role = roleOf(request);
    if (role !== 'ADMIN' && role !== 'PROCUREMENT_MANAGER') return err(403, 'FORBIDDEN', 'Your role cannot start an offboarding.', request);
    const body = (await request.json().catch(() => ({}))) as { supplier_id?: string; reason?: string; target_date?: string };
    const supplier = lifecycleSuppliers.find((s) => s.id === body.supplier_id);
    if (!supplier) return err(400, 'VALIDATION_ERROR', 'Unknown supplier.', request);
    if (!body.reason?.trim() || !body.target_date) return err(400, 'VALIDATION_ERROR', 'Reason and target date are required.', request);
    if (offboardings.some((o) => o.supplier_id === supplier.id && o.status === 'IN_PROGRESS')) {
      return err(409, 'CONFLICT', 'An offboarding is already in progress for this supplier.', request);
    }
    const o: Offboarding = {
      id: `OFB-${++seq}`,
      supplier_id: supplier.id,
      supplier_name: supplier.name,
      reason: body.reason.trim(),
      status: 'IN_PROGRESS',
      target_date: body.target_date,
      started_on: MOCK_TODAY,
      checklist: checklistOf([]),
    };
    offboardings = [o, ...offboardings];
    supplier.stage = 'OFFBOARDING';
    supplier.days_in_stage = 0;
    return HttpResponse.json(o, { status: 201 });
  }),
  http.patch(`${API}/lifecycle/offboardings/:id/checklist`, async ({ params, request }) => {
    const role = roleOf(request);
    if (role !== 'ADMIN' && role !== 'PROCUREMENT_MANAGER') return err(403, 'FORBIDDEN', 'Your role cannot change the checklist.', request);
    const o = offboardings.find((x) => x.id === params.id);
    if (!o) return err(404, 'NOT_FOUND', 'Offboarding not found.', request);
    const body = (await request.json().catch(() => ({}))) as { key?: ChecklistKey; done?: boolean };
    const item = o.checklist.find((c) => c.key === body.key);
    if (!item || typeof body.done !== 'boolean') return err(400, 'VALIDATION_ERROR', 'key and done are required.', request);
    item.done = body.done;
    o.status = o.checklist.every((c) => c.done) ? 'COMPLETED' : 'IN_PROGRESS';
    const supplier = lifecycleSuppliers.find((s) => s.id === o.supplier_id);
    if (supplier) {
      const next: LifecycleStage = o.status === 'COMPLETED' ? 'OFFBOARDED' : 'OFFBOARDING';
      if (supplier.stage !== next) {
        supplier.stage = next;
        supplier.days_in_stage = 0;
      }
    }
    return HttpResponse.json(o);
  }),

  http.get(`${API}/lifecycle/stage-requests`, ({ request }) => {
    const status = new URL(request.url).searchParams.get('status');
    const items = stageRequests.filter((r) => !status || r.status === status);
    // DRF PageNumberPagination: default size 25, page_size honoured up to 100, 404 past the end.
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const size = Math.min(100, Math.max(1, Number(url.searchParams.get('page_size')) || 25));
    const start = (page - 1) * size;
    if (page > 1 && start >= items.length) return err(404, 'NOT_FOUND', 'Invalid page.', request);
    const link = (n: number) => {
      const u = new URL(request.url);
      u.searchParams.set('page', String(n));
      return u.toString();
    };
    return HttpResponse.json({
      count: items.length,
      next: start + size < items.length ? link(page + 1) : null,
      previous: page > 1 ? link(page - 1) : null,
      results: items.slice(start, start + size),
    });
  }),
  http.post(`${API}/lifecycle/suppliers/:id/stage-requests`, async ({ params, request }) => {
    const role = roleOf(request);
    const user = userOf(request);
    if (!user) return err(401, 'UNAUTHENTICATED', 'Authentication credentials were not provided or are invalid.', request);
    if (!isDecider(role)) return err(403, 'FORBIDDEN', 'Your role cannot request a stage change.', request);
    const supplier = lifecycleSuppliers.find((s) => s.id === params.id);
    if (!supplier) return err(404, 'NOT_FOUND', 'Supplier not found.', request);
    const body = (await request.json().catch(() => ({}))) as { to_stage?: LifecycleStage; reason?: string };
    if (!body.reason?.trim()) return err(400, 'VALIDATION_ERROR', 'A note is required.', request);
    if (!body.to_stage || nextStageFor(supplier.stage) !== body.to_stage) {
      return err(422, 'BUSINESS_RULE', 'Not a legal move: only Prospect or Onboarding to Qualified, and Qualified to Active.', request);
    }
    if (stageRequests.some((r) => r.supplier_id === supplier.id && r.status === 'PENDING')) {
      return err(409, 'CONFLICT', 'A stage request is already pending for this supplier.', request);
    }
    const sr: StageRequest = {
      id: `SRQ-${String(++srqSeq).padStart(6, '0')}`,
      supplier_id: supplier.id,
      supplier_name: supplier.name,
      from_stage: supplier.stage,
      to_stage: body.to_stage,
      status: 'PENDING',
      requested_by: user.id,
      requested_by_name: user.name,
      requested_at: `${MOCK_TODAY}T09:00:00Z`,
      decided_by: null,
      decided_at: null,
      reason: body.reason.trim(),
      comment: null,
    };
    stageRequests = [sr, ...stageRequests];
    lifecycleAudit.push({ action: 'lifecycle.stage.requested', request_id: sr.id, supplier_id: sr.supplier_id, actor: user.name, at: sr.requested_at, detail: `${sr.from_stage} -> ${sr.to_stage}` });
    return HttpResponse.json(sr, { status: 201 });
  }),
  ...(['approve', 'reject'] as const).map((decision) =>
    http.post(`${API}/lifecycle/stage-requests/:id/${decision}`, async ({ params, request }) => {
      const role = roleOf(request);
      const user = userOf(request);
      if (!user) return err(401, 'UNAUTHENTICATED', 'Authentication credentials were not provided or are invalid.', request);
      if (!isDecider(role)) return err(403, 'FORBIDDEN', 'Your role cannot decide a stage request.', request);
      const sr = stageRequests.find((r) => r.id === params.id);
      if (!sr) return err(404, 'NOT_FOUND', 'Stage request not found.', request);
      const body = (await request.json().catch(() => ({}))) as { comment?: string };
      const comment = body.comment?.trim() ?? '';
      if (decision === 'reject' && !comment) return err(400, 'VALIDATION_ERROR', 'A comment is required to reject.', request);
      if (sr.status !== 'PENDING') return err(409, 'CONFLICT', 'This request has already been decided.', request);
      if (sr.requested_by === user.id) return err(409, 'CONFLICT', 'You cannot decide your own request.', request);
      const supplier = lifecycleSuppliers.find((s) => s.id === sr.supplier_id);
      if (decision === 'approve') {
        if (!supplier || supplier.stage !== sr.from_stage) return err(409, 'CONFLICT', 'The supplier is no longer in the requested starting stage.', request);
        const failing = failingDocuments(documentCheck(documents, sr.supplier_id));
        if (failing.length > 0) {
          return err(422, 'BUSINESS_RULE', 'Required documents are missing, expired or expiring. Nothing was changed.', request, {
            documents: failing.map((f) => ({ type: f.type, status: f.status, expires_on: f.expires_on })),
          });
        }
        supplier.stage = sr.to_stage;
        supplier.days_in_stage = 0;
      }
      sr.status = decision === 'approve' ? 'APPROVED' : 'REJECTED';
      sr.decided_by = user.id;
      sr.decided_at = `${MOCK_TODAY}T10:00:00Z`;
      sr.comment = comment || null;
      lifecycleAudit.push({
        action: decision === 'approve' ? 'lifecycle.stage.changed' : 'lifecycle.stage.rejected',
        request_id: sr.id,
        supplier_id: sr.supplier_id,
        actor: user.name,
        at: sr.decided_at,
        detail: comment,
      });
      return HttpResponse.json(sr);
    }),
  ),
];
