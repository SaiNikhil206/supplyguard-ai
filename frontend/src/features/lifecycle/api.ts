/**
 * Lifecycle API (PROVISIONAL, S-06 g). Paths:
 *   GET   /lifecycle/suppliers                       -> { results: LifecycleSupplier[] }
 *   GET   /lifecycle/documents                       -> { results: SupplierDocument[] }
 *   GET   /lifecycle/scorecards/:supplierId          -> Scorecard
 *   GET   /lifecycle/offboardings                    -> { results: Offboarding[] }
 *   POST  /lifecycle/offboardings                    -> Offboarding (201); ADMIN / PROCUREMENT_MANAGER only
 *   PATCH /lifecycle/offboardings/:id/checklist      -> Offboarding; body { key, done }; same roles
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import type {
  ChecklistKey,
  LifecycleSupplier,
  Offboarding,
  Scorecard,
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

export const lifecycleKeys = {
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
