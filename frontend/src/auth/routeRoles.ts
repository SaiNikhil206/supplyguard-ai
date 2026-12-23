import type { Role } from '@/api/types';

/**
 * Roles that may open each gated page. Mirrors ROLE_MATRIX in backend/apps/accounts/permissions.py
 * (`integrations.status` GET = ADMIN; `audit.read` GET = ADMIN + PROCUREMENT_MANAGER).
 * Route guard, nav item and the header ERP pill all read from here so they agree.
 */
export const ROUTE_ROLES = {
  integrations: ['ADMIN'],
  audit: ['ADMIN', 'PROCUREMENT_MANAGER'],
  reconciliation: ['ADMIN', 'PROCUREMENT_MANAGER'],
} as const satisfies Record<string, readonly Role[]>;
