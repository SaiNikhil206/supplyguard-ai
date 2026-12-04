/**
 * Reconciliation API (FR-21, contract change L, PROPOSED, U-11). Mock-only until the backend exists.
 *   GET  /executions/reconciliation       -> ReconciliationReport; ADMIN / PROCUREMENT_MANAGER only (others 403)
 *   POST /executions/reconciliation/run   -> 202 { run }; same roles; 409 if a run is already in flight
 * Nothing here writes to the ERP; a drift fix needs a new approval on the case.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';

export type DriftKind = 'MISSING' | 'PARTIAL' | 'CHANGED_AFTER_WRITE';
/** ASSUMPTION: contract L has no per-item status. OPEN = drift still present, RESOLVED = fixed by a later approved change. */
export type DriftStatus = 'OPEN' | 'RESOLVED';

export const DRIFT_KINDS: DriftKind[] = ['MISSING', 'PARTIAL', 'CHANGED_AFTER_WRITE'];
export const DRIFT_LABEL: Record<DriftKind, string> = {
  MISSING: 'Missing',
  PARTIAL: 'Partial',
  CHANGED_AFTER_WRITE: 'Changed after write',
};

export interface ReconciliationRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  trigger: 'SCHEDULED' | 'ON_DEMAND';
  checked_count: number;
  drift_count: number;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
}

export interface DriftItem {
  execution_id: string;
  case_id: string;
  po_id: string;
  kind: DriftKind;
  /** ASSUMPTION: field -> value maps (contract L leaves the shape open). */
  expected: Record<string, string | number>;
  actual: Record<string, string | number> | null;
  detected_at: string;
  status: DriftStatus;
}

export interface ReconciliationReport {
  run: ReconciliationRun;
  items: DriftItem[];
}

export const reconciliationKey = ['executions', 'reconciliation'] as const;

export const getReconciliation = () => apiFetch<ReconciliationReport>('/executions/reconciliation?page_size=100');
export const runReconciliation = () =>
  apiFetch<{ run: ReconciliationRun }>('/executions/reconciliation/run', { method: 'POST' });

export const useReconciliation = () => useQuery({ queryKey: reconciliationKey, queryFn: getReconciliation, retry: false });

export function useRunReconciliation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runReconciliation,
    onSuccess: () => qc.invalidateQueries({ queryKey: reconciliationKey }),
  });
}

export function countByKind(items: DriftItem[]): Record<DriftKind, number> {
  const out: Record<DriftKind, number> = { MISSING: 0, PARTIAL: 0, CHANGED_AFTER_WRITE: 0 };
  for (const i of items) if (i.status === 'OPEN') out[i.kind] += 1;
  return out;
}

export function filterDrift(items: DriftItem[], kind: DriftKind | '', status: DriftStatus | ''): DriftItem[] {
  return items.filter((i) => (!kind || i.kind === kind) && (!status || i.status === status));
}
