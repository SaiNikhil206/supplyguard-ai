/**
 * MSW handlers for Supplier Lifecycle Management (R-15). PROVISIONAL shapes until S-06 g.
 * Deterministic synthetic data; "today" is fixed at 2026-12-02 so document statuses never drift.
 * Offboardings are stateful (reset with `resetLifecycleMock()`).
 */
import { http, HttpResponse, type HttpHandler } from 'msw';
import { suppliers as baseSuppliers } from '../fixtures';
import {
  CHECKLIST_KEYS,
  type ChecklistKey,
  type DocumentStatus,
  type DocumentType,
  type LifecycleStage,
  type LifecycleSupplier,
  type Offboarding,
  type Scorecard,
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

function err(status: number, code: string, message: string, request: Request) {
  const cid = request.headers.get('X-Correlation-ID') ?? crypto.randomUUID();
  return HttpResponse.json({ error: { code, message, details: {}, correlation_id: cid } }, { status, headers: { 'X-Correlation-ID': cid } });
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

const checklistOf = (done: ChecklistKey[]) => CHECKLIST_KEYS.map((key) => ({ key, label: CHECKLIST_LABELS[key], done: done.includes(key) }));

export function resetLifecycleMock() {
  lifecycleSuppliers = buildSuppliers();
  documents = buildDocuments(lifecycleSuppliers);
  seq = 2;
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
];
