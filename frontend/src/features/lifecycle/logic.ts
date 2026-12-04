import type { Role } from '@/api/types';
import {
  OFFBOARDING_ROLES,
  REQUIRED_DOCUMENT_TYPES,
  STAGES,
  STAGE_ROLES,
  type DocumentCheckItem,
  type DocumentStatus,
  type LifecycleStage,
  type LifecycleSupplier,
  type Offboarding,
  type SupplierDocument,
} from './types';

export const STAGE_LABEL: Record<LifecycleStage, string> = {
  PROSPECT: 'Prospect',
  ONBOARDING: 'Onboarding',
  QUALIFICATION: 'Qualification',
  ACTIVE: 'Active',
  UNDER_REVIEW: 'Under review',
  OFFBOARDING: 'Offboarding',
  OFFBOARDED: 'Offboarded',
};

/** Group suppliers into every stage column (empty stages included), longest-in-stage first. */
export function groupByStage(items: LifecycleSupplier[]): Record<LifecycleStage, LifecycleSupplier[]> {
  const out = Object.fromEntries(STAGES.map((s) => [s, [] as LifecycleSupplier[]])) as Record<LifecycleStage, LifecycleSupplier[]>;
  for (const s of items) out[s.stage].push(s);
  for (const s of STAGES) out[s].sort((a, b) => b.days_in_stage - a.days_in_stage || a.name.localeCompare(b.name));
  return out;
}

export function filterSuppliers(items: LifecycleSupplier[], search: string, category: string): LifecycleSupplier[] {
  const q = search.trim().toLowerCase();
  return items.filter(
    (s) => (!category || s.category === category) && (!q || s.name.toLowerCase().includes(q) || s.owner.toLowerCase().includes(q)),
  );
}

const URGENCY: Record<DocumentStatus, number> = { EXPIRED: 0, MISSING: 1, EXPIRING: 2, VALID: 3 };

/** Most urgent first: expired, missing, expiring (soonest first), then valid (soonest first). */
export function sortDocumentsByUrgency(docs: SupplierDocument[]): SupplierDocument[] {
  return [...docs].sort((a, b) => {
    if (URGENCY[a.status] !== URGENCY[b.status]) return URGENCY[a.status] - URGENCY[b.status];
    const ae = a.expires_on ?? '';
    const be = b.expires_on ?? '';
    if (ae !== be) return ae < be ? -1 : 1;
    return a.supplier_name.localeCompare(b.supplier_name);
  });
}

export function checklistProgress(o: Pick<Offboarding, 'checklist'>): { done: number; total: number; pct: number } {
  const total = o.checklist.length;
  const done = o.checklist.filter((c) => c.done).length;
  return { done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function canManageOffboarding(role: Role | undefined): boolean {
  return !!role && OFFBOARDING_ROLES.includes(role);
}

export const DOC_LABEL: Record<string, string> = {
  ISO_9001: 'ISO 9001',
  INSURANCE: 'Insurance',
  TAX_CERT: 'Tax certificate',
  NDA: 'NDA',
  ESG: 'ESG declaration',
  BANK_DETAILS: 'Bank details',
};

export interface LifecycleKpis {
  onboarding: number;
  qualified: number;
  expiring: number;
  offboarding: number;
  avgScore: string;
}

/** Header KPIs. "Qualified" = suppliers that passed qualification (Active or Under review). */
export function computeKpis(
  suppliers: LifecycleSupplier[] = [],
  docs: SupplierDocument[] = [],
  offboardings: Offboarding[] = [],
): LifecycleKpis {
  const scores = suppliers.filter((s) => s.stage === 'ACTIVE' && s.score !== null).map((s) => s.score as number);
  return {
    onboarding: suppliers.filter((s) => s.stage === 'ONBOARDING').length,
    qualified: suppliers.filter((s) => s.stage === 'ACTIVE' || s.stage === 'UNDER_REVIEW').length,
    expiring: docs.filter((d) => d.status === 'EXPIRING').length,
    offboarding: offboardings.filter((o) => o.status === 'IN_PROGRESS').length,
    avgScore: scores.length ? String(Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)) : '-',
  };
}

/** Legal moves for a stage request: Prospect/Onboarding -> Qualified -> Active. Anything else is not requestable. */
export function nextStageFor(stage: LifecycleStage): LifecycleStage | null {
  if (stage === 'PROSPECT' || stage === 'ONBOARDING') return 'QUALIFICATION';
  if (stage === 'QUALIFICATION') return 'ACTIVE';
  return null;
}

export function requestActionLabel(stage: LifecycleStage): string | null {
  const next = nextStageFor(stage);
  return next === 'QUALIFICATION' ? 'Request qualification' : next === 'ACTIVE' ? 'Request activation' : null;
}

export function canRequestStage(role: Role | undefined): boolean {
  return !!role && STAGE_ROLES.includes(role);
}

/** One row per required document type; a type with no record counts as MISSING. */
export function documentCheck(docs: SupplierDocument[], supplierId: string): DocumentCheckItem[] {
  return REQUIRED_DOCUMENT_TYPES.map((type) => {
    const d = docs.find((x) => x.supplier_id === supplierId && x.type === type);
    return { type, status: d?.status ?? 'MISSING', expires_on: d?.expires_on ?? null };
  });
}

export const failingDocuments = (items: DocumentCheckItem[]) => items.filter((i) => i.status !== 'VALID');
