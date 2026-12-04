/**
 * Lifecycle API (PROVISIONAL, S-06 g). Paths:
 *   GET   /lifecycle/suppliers                       -> { results: LifecycleSupplier[] }
 *   GET   /lifecycle/documents                       -> { results: SupplierDocument[] }
 *   GET   /lifecycle/scorecards/:supplierId          -> Scorecard
 *   GET   /lifecycle/offboardings                    -> { results: Offboarding[] }
 *   POST  /lifecycle/offboardings                    -> Offboarding (201); ADMIN / PROCUREMENT_MANAGER only
 *   PATCH /lifecycle/offboardings/:id/checklist      -> Offboarding; body { key, done }; same roles
 *   POST  /lifecycle/suppliers/:id/stage-requests    -> StageRequest (201); body { to_stage, reason }; ADMIN / PROCUREMENT_MANAGER
 *   GET   /lifecycle/stage-requests?status=&page=&page_size= -> Paginated<StageRequest> (count/next/previous/results)
 *   POST  /lifecycle/stage-requests/:id/approve|reject -> StageRequest; body { comment }; 422 BUSINESS_RULE lists failing documents
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import type { Paginated } from '@/api/types';
import type {
  ChecklistKey,
  LifecycleSupplier,
  Offboarding,
  CreateStageRequestInput,
  DecideStageRequestInput,
  Scorecard,
  StageRequest,
  StageRequestStatus,
  StartOffboardingInput,
  SupplierDocument,
} from './types';

interface List<T> {
  results: T[];
}

export const listLifecycleSuppliers = () => apiFetch<List<LifecycleSupplier>>('/lifecycle/suppliers');
export const listDocuments = () => apiFetch<List<SupplierDocument>>('/lifecycle/documents');
export const getScorecard = (supplierId: string) => apiFetch<Scorecard>(`/lifecycle/scorecards/${encodeURIComponent(supplierId)}`);
export const listOffboardings = () => apiFetch<List<Offboarding>>('/lifecycle/offboardings');
export const startOffboarding = (input: StartOffboardingInput) =>
  apiFetch<Offboarding>('/lifecycle/offboardings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
export const setChecklistItem = (id: string, key: ChecklistKey, done: boolean) =>
  apiFetch<Offboarding>(`/lifecycle/offboardings/${encodeURIComponent(id)}/checklist`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, done }),
  });

export const listStageRequests = (opts: { status?: StageRequestStatus; page?: number; page_size?: number } = {}) => {
  const q = new URLSearchParams();
  if (opts.status) q.set('status', opts.status);
  if (opts.page) q.set('page', String(opts.page));
  if (opts.page_size) q.set('page_size', String(opts.page_size));
  const qs = q.toString();
  return apiFetch<Paginated<StageRequest>>(`/lifecycle/stage-requests${qs ? `?${qs}` : ''}`);
};
export const createStageRequest = (input: CreateStageRequestInput) =>
  apiFetch<StageRequest>(`/lifecycle/suppliers/${encodeURIComponent(input.supplier_id)}/stage-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to_stage: input.to_stage, reason: input.reason }),
  });
export const decideStageRequest = (input: DecideStageRequestInput) =>
  apiFetch<StageRequest>(`/lifecycle/stage-requests/${encodeURIComponent(input.id)}/${input.decision}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ comment: input.comment }),
  });

export const lifecycleKeys = {
  stageRequests: ['lifecycle', 'stage-requests'] as const,
  suppliers: ['lifecycle', 'suppliers'] as const,
  documents: ['lifecycle', 'documents'] as const,
  scorecard: (id: string) => ['lifecycle', 'scorecard', id] as const,
  offboardings: ['lifecycle', 'offboardings'] as const,
};

export const useLifecycleSuppliers = () =>
  useQuery({ queryKey: lifecycleKeys.suppliers, queryFn: listLifecycleSuppliers, select: (d) => d.results });
export const useDocuments = () =>
  useQuery({ queryKey: lifecycleKeys.documents, queryFn: listDocuments, select: (d) => d.results });
export const useScorecard = (supplierId: string) =>
  useQuery({ queryKey: lifecycleKeys.scorecard(supplierId), queryFn: () => getScorecard(supplierId), enabled: !!supplierId });
export const useOffboardings = () =>
  useQuery({ queryKey: lifecycleKeys.offboardings, queryFn: listOffboardings, select: (d) => d.results });

export function useStartOffboarding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: startOffboarding,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: lifecycleKeys.offboardings });
      void qc.invalidateQueries({ queryKey: lifecycleKeys.suppliers });
    },
  });
}

export function useSetChecklistItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; key: ChecklistKey; done: boolean }) => setChecklistItem(v.id, v.key, v.done),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: lifecycleKeys.offboardings });
      void qc.invalidateQueries({ queryKey: lifecycleKeys.suppliers });
    },
  });
}

export const useStageRequests = () =>
  useQuery({ queryKey: lifecycleKeys.stageRequests, queryFn: () => listStageRequests({ page_size: 100 }), select: (d) => d.results });

export function useCreateStageRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createStageRequest,
    onSuccess: () => void qc.invalidateQueries({ queryKey: lifecycleKeys.stageRequests }),
  });
}

export function useDecideStageRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: decideStageRequest,
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: lifecycleKeys.stageRequests });
      void qc.invalidateQueries({ queryKey: lifecycleKeys.suppliers });
    },
  });
}
