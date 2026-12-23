/**
 * Reconciliation API (FR-21, contract change L, PROPOSED, U-11). Mock-only until the backend exists.
 *   GET  /executions/reconciliation       -> ReconciliationReport; ADMIN / PROCUREMENT_MANAGER only (others 403)
 *   POST /executions/reconciliation/run   -> 202 { run }; same roles; 409 if a run is already in flight
 * Nothing here writes to the ERP; a drift fix needs a new approval on the case.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import type { Paginated } from '@/api/types';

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
  /** ASSUMPTION (extra): open drift per kind across the whole run, so the summary is right when the table is paged. */
  drift_by_kind: Record<DriftKind, number>;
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

/** ASSUMPTION: standard paginated envelope (CONTRACTS section 1) plus `run`; contract L names the list `items[]`. */
export interface ReconciliationReport extends Paginated<DriftItem> {
  run: ReconciliationRun;
}

export interface ReconciliationQuery {
  kind: DriftKind | '';
  status: DriftStatus | '';
  from: string;
  to: string;
  page: number;
}

export const RECONCILIATION_PAGE_SIZE = 4;
export const RUN_POLL_MS = 1000;

export const reconciliationKey = ['executions', 'reconciliation'] as const;

export function getReconciliation(q: ReconciliationQuery) {
  const p = new URLSearchParams({ page: String(q.page), page_size: String(RECONCILIATION_PAGE_SIZE) });
  if (q.kind) p.set('kind', q.kind);
  if (q.status) p.set('status', q.status);
  if (q.from) p.set('from', q.from);
  if (q.to) p.set('to', q.to);
  return apiFetch<ReconciliationReport>(`/executions/reconciliation?${p.toString()}`);
}
export const runReconciliation = () =>
  apiFetch<{ run: ReconciliationRun }>('/executions/reconciliation/run', { method: 'POST' });

export const useReconciliation = (q: ReconciliationQuery) =>
  useQuery({
    queryKey: [...reconciliationKey, q],
    queryFn: () => getReconciliation(q),
    retry: false,
    placeholderData: keepPreviousData,
    refetchInterval: (query) => (query.state.data?.run.status === 'RUNNING' ? RUN_POLL_MS : false),
  });

export function useRunReconciliation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: runReconciliation,
    onSuccess: () => qc.invalidateQueries({ queryKey: reconciliationKey }),
  });
}
