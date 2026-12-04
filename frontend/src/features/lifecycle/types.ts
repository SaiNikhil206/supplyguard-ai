/**
 * Supplier Lifecycle Management types (R-15). PROVISIONAL: the backend contract arrives with S-06 g;
 * everything is served by MSW (`src/mocks/handlers/lifecycle.ts`) until then.
 */
import type { Role } from '@/api/types';

export const STAGES = ['PROSPECT', 'ONBOARDING', 'QUALIFICATION', 'ACTIVE', 'UNDER_REVIEW', 'OFFBOARDING', 'OFFBOARDED'] as const;
export type LifecycleStage = (typeof STAGES)[number];

export interface LifecycleSupplier {
  id: string;
  name: string;
  category: string;
  country: string;
  stage: LifecycleStage;
  /** Whole days since the supplier entered the current stage. */
  days_in_stage: number;
  owner: string;
  /** Latest overall scorecard score 0-100; null before the supplier has any deliveries. */
  score: number | null;
}

export type DocumentType = 'ISO_9001' | 'INSURANCE' | 'TAX_CERT' | 'NDA' | 'ESG' | 'BANK_DETAILS';
export type DocumentStatus = 'VALID' | 'EXPIRING' | 'EXPIRED' | 'MISSING';

export interface SupplierDocument {
  id: string;
  supplier_id: string;
  supplier_name: string;
  type: DocumentType;
  status: DocumentStatus;
  /** YYYY-MM-DD; null when the document is missing. */
  expires_on: string | null;
}

export interface ScorecardPoint {
  /** YYYY-MM */
  month: string;
  on_time_pct: number;
  quality_pct: number;
  cost_variance_pct: number;
  responsiveness_hours: number;
}

export interface Scorecard {
  supplier_id: string;
  supplier_name: string;
  grade: 'A' | 'B' | 'C' | 'D';
  /** 0-100 */
  overall_score: number;
  on_time_pct: number;
  quality_ppm: number;
  quality_acceptance_pct: number;
  /** Positive = paying more than the quoted price. */
  cost_variance_pct: number;
  responsiveness_hours: number;
  trend: ScorecardPoint[];
}

export type OffboardingStatus = 'IN_PROGRESS' | 'COMPLETED';

export const CHECKLIST_KEYS = ['OPEN_POS_CLOSED', 'FINAL_PAYMENT', 'ACCESS_REVOKED', 'DOCUMENTS_ARCHIVED', 'ERP_VENDOR_BLOCKED'] as const;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export interface ChecklistItem {
  key: ChecklistKey;
  label: string;
  done: boolean;
}

export interface Offboarding {
  id: string;
  supplier_id: string;
  supplier_name: string;
  reason: string;
  status: OffboardingStatus;
  target_date: string; // YYYY-MM-DD
  started_on: string; // YYYY-MM-DD
  checklist: ChecklistItem[];
}

export interface StartOffboardingInput {
  supplier_id: string;
  reason: string;
  target_date: string;
}

/** Roles allowed to start an offboarding and tick checklist items (others are read-only). */
export const OFFBOARDING_ROLES: Role[] = ['ADMIN', 'PROCUREMENT_MANAGER'];

// ---- Stage requests (R-28, FR-09 minimal; API_CONTRACT_CHANGES section J, PROPOSED) ----
// "Qualified" in the BRD is the existing `QUALIFICATION` stage.
export type StageRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface StageRequest {
  id: string; // SRQ-000001
  supplier_id: string;
  supplier_name: string;
  from_stage: LifecycleStage;
  to_stage: LifecycleStage;
  status: StageRequestStatus;
  requested_by: string; // user id
  requested_by_name: string;
  requested_at: string;
  decided_by: string | null;
  decided_at: string | null;
  reason: string;
  comment: string | null;
}

export interface CreateStageRequestInput {
  supplier_id: string;
  to_stage: LifecycleStage;
  reason: string;
}

export interface DecideStageRequestInput {
  id: string;
  decision: 'approve' | 'reject';
  comment: string;
}

/** Documents a supplier must hold (valid, not expiring) before it can be qualified or activated. */
export const REQUIRED_DOCUMENT_TYPES: DocumentType[] = ['ISO_9001', 'INSURANCE', 'TAX_CERT', 'NDA'];

/** Roles that may request a stage move and decide one (the decider must differ from the requester). */
export const STAGE_ROLES: Role[] = ['ADMIN', 'PROCUREMENT_MANAGER'];

export interface DocumentCheckItem {
  type: DocumentType;
  status: DocumentStatus;
  expires_on: string | null;
}
