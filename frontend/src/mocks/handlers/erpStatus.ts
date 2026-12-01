import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ErpStatus } from '@/features/erp/api';

/** PROVISIONAL (R-18): GET /api/v1/integrations/erp-status until S-06 a/h lands. Name comes from the API ("Mock ERP" now, SAP later). */
const API = '*/api/v1';

const defaults = (): ErpStatus => ({
  erp_type: 'mock',
  display_name: 'Mock ERP',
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

export const erpStatusHandlers: HttpHandler[] = [
  http.get(`${API}/integrations/erp-status`, () => HttpResponse.json(current)),
];
