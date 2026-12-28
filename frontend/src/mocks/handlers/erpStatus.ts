import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ErrorCode } from '@/api/types';
import { INTEGRATION_PAGE_ROLES, type ErpStatus } from '@/features/erp/api';
import type { MockUser } from '../fixtures';

/** GET /api/v1/integrations/erp-status (R-18). Defaults match the backend's built-in provider (`apps/integrations/erp.py`). */
const API = '*/api/v1';

const defaults = (): ErpStatus => ({
  erp_type: 'django',
  display_name: 'SupplyGuard ERP (built-in)',
  status: 'connected',
  last_sync_at: new Date(Date.now() - 2 * 60_000).toISOString(),
  last_error: null,
  latency_ms: 84,
});

let current: ErpStatus = defaults();

/** Test/dev hook: override fields of the served ERP status. */
export function setErpStatusMock(patch: Partial<ErpStatus>) {
  current = { ...current, ...patch };
}
export function resetErpStatusMock() {
  current = defaults();
}

type Args = { request: Request; params: Record<string, string | readonly string[] | undefined> };
interface Deps {
  protectedRoute: (fn: (ctx: Args & { user: MockUser; url: URL }) => Response | Promise<Response>) => (args: Args) => Response | Promise<Response>;
  errorResponse: (status: number, code: ErrorCode, message: string, request: Request) => Response;
}

/** Like the backend: only the roles of the Integration Center may read it. */
export const createErpStatusHandlers = ({ protectedRoute, errorResponse }: Deps): HttpHandler[] => [
  http.get(
    `${API}/integrations/erp-status`,
    protectedRoute(({ request, user }) =>
      (INTEGRATION_PAGE_ROLES as readonly string[]).includes(user.role)
        ? HttpResponse.json(current)
        : errorResponse(403, 'FORBIDDEN', 'Admin role required.', request),
    ),
  ),
];
