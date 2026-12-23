import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { ROUTE_ROLES } from '@/auth/routeRoles';
import { listRiskCases } from '@/api/endpoints';
import { PENDING_STATUSES } from '@/api/approvals';
import { useStageRequests } from '@/features/lifecycle/api';
import { getReconciliation, reconciliationKey } from '@/features/reconciliation/api';

export interface NavBadge {
  count: number;
  /** Screen-reader wording, e.g. "waiting for approval". */
  noun: string;
}

/**
 * Cheap count badges from the existing endpoints (no new API). A badge is omitted while loading, on error,
 * and when the count is zero, so a failed call never shows a wrong number.
 */
export function useNavBadges(): Record<string, NavBadge> {
  const { hasRole } = useAuth();

  const approvals = useQuery({
    // Under 'risk-cases' so a decision or a simulated disruption refreshes it: the sidebar never unmounts.
    queryKey: ['risk-cases', 'nav-badge', 'approvals'],
    refetchInterval: 60_000,
    queryFn: async () => {
      const pages = await Promise.all(PENDING_STATUSES.map((status) => listRiskCases({ status, page_size: 1 })));
      return pages.reduce((n, p) => n + p.count, 0);
    },
    retry: false,
  });

  const canReconcile = hasRole(...ROUTE_ROLES.reconciliation);
  const drifts = useQuery({
    queryKey: [...reconciliationKey, 'nav-badge'],
    queryFn: () => getReconciliation({ kind: '', status: '', from: '', to: '', page: 1 }),
    select: (r) => Object.values(r.run.drift_by_kind).reduce((n, c) => n + c, 0),
    enabled: canReconcile,
    retry: false,
  });

  const stages = useStageRequests();

  const out: Record<string, NavBadge> = {};
  if (!approvals.isError && approvals.data) out['/approvals'] = { count: approvals.data, noun: 'waiting for approval' };
  if (canReconcile && !drifts.isError && drifts.data) out['/reconciliation'] = { count: drifts.data, noun: 'open drifts' };
  if (!stages.isError && stages.data) {
    out['/lifecycle'] = { count: stages.data.filter((s) => s.status === 'PENDING').length, noun: 'pending stage requests' };
  }
  for (const k of Object.keys(out)) if (out[k].count <= 0) delete out[k];
  return out;
}
