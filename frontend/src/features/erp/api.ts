import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import { ROUTE_ROLES } from '@/auth/routeRoles';
import type { BadgeTone } from '@/components/ui';

/**
 * PROVISIONAL (R-18): the backend ERP adapter status endpoint does not exist yet (team item S-06 a/h).
 * Shape served by `src/mocks/handlers/erpStatus.ts`; S-06 / CONTRACTS should adopt or replace it.
 * The ERP name always comes from `display_name` - never hard-code "Mock ERP" / "SAP" in screens.
 */
export type ErpConnectionStatus = 'connected' | 'degraded' | 'down';

export interface ErpStatus {
  erp_type: string; // "django" (built-in) or "http" (external)
  display_name: string;
  status: ErpConnectionStatus;
  last_sync_at: string | null;
  last_error?: string | null;
  latency_ms: number | null;
}

/** GET /api/v1/integrations/erp-status (PROVISIONAL, S-06 a/h). */
export const getErpStatus = () => apiFetch<ErpStatus>('/integrations/erp-status');

export const erpStatusKey = ['integrations', 'erp-status'] as const;
export const ERP_STATUS_POLL_MS = 60_000;

/** PROVISIONAL (S-06 a/h). Refetches every 60 s. */
export const useErpStatus = ({ enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: erpStatusKey, queryFn: getErpStatus, refetchInterval: ERP_STATUS_POLL_MS, enabled });

export const ERP_STATUS_META: Record<ErpConnectionStatus, { label: string; tone: BadgeTone; dot: string }> = {
  connected: { label: 'Connected', tone: 'success', dot: 'bg-success-fill' },
  degraded: { label: 'Degraded', tone: 'warning', dot: 'bg-warning-fill' },
  down: { label: 'Down', tone: 'danger', dot: 'bg-danger-fill' },
};

/** Roles that can open /integrations (same source as the route guard and nav item). */
export const INTEGRATION_PAGE_ROLES = ROUTE_ROLES.integrations;
