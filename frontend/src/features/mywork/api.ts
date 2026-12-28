/**
 * `GET /me/work-items` (FR-10, R-24). PROPOSED contract: API_CONTRACT_CHANGES.md section H.
 * Items are derived on the server; the role filtering happens there too.
 */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import type { Paginated, Severity } from '@/api/types';

export const WORK_KINDS = [
  'CASE_NEEDS_APPROVAL',
  'EXECUTION_FAILED',
  'STAGE_REQUEST',
  'DOCUMENT_EXPIRED',
  'DOCUMENT_EXPIRING',
  'RISK_ALERT',
] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

export interface WorkItem {
  id: string; // kind:entity_id
  kind: WorkKind;
  title: string;
  severity: Severity | null;
  entity_type: string;
  entity_id: string;
  due_at: string | null;
  waiting_since: string;
  route: string; // app path, no host
}

export interface WorkItemsPage extends Paginated<WorkItem> {
  /** Per kind over all of the user's items: ignores the `kind` filter and paging. */
  counts_by_kind: Record<WorkKind, number>;
}

export const WORK_PAGE_SIZE = 25;

export function getWorkItems(kind: WorkKind | '', page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: String(WORK_PAGE_SIZE) });
  if (kind) params.set('kind', kind);
  return apiFetch<WorkItemsPage>(`/me/work-items?${params.toString()}`);
}

export const useWorkItems = (kind: WorkKind | '', page: number) =>
  useQuery({
    queryKey: ['me', 'work-items', kind, page],
    queryFn: () => getWorkItems(kind, page),
    placeholderData: keepPreviousData,
    // The inbox must reflect a decision made a moment ago on another page.
    staleTime: 0,
    refetchOnMount: 'always',
  });
