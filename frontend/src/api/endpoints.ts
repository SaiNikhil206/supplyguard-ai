import { apiFetch } from './client';
import type {
  AgentSummary,
  DashboardSummary,
  Me,
  MeResponse,
  ProfilePatch,
  Paginated,
  ImpactChain,
  RiskCaseDetail,
  RiskCaseFilters,
  RiskCaseListItem,
  SimulateResult,
  SimulateScenario,
  Supplier,
  SupplierDetail,
  SupplierFilters,
} from './types';

export function qs(params: object = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

function toMe(r: MeResponse): Me {
  return {
    user: {
      id: r.id,
      full_name: r.name || r.email,
      email: r.email,
      ...(r.phone !== undefined && { phone: r.phone }),
      ...(r.job_title !== undefined && { job_title: r.job_title }),
      ...(r.notifications !== undefined && { notifications: r.notifications }),
    },
    tenant: r.tenant,
    role: r.role,
  };
}

export async function getMe(): Promise<Me> {
  return toMe(await apiFetch<MeResponse>('/me'));
}

/** PROVISIONAL: the real `PATCH /me` is pending (Uday); MSW answers it for now. */
export async function updateMe(patch: ProfilePatch): Promise<Me> {
  return toMe(await apiFetch<MeResponse>('/me', { method: 'PATCH', body: JSON.stringify(patch) }));
}

export const listSuppliers = (filters: SupplierFilters = {}) =>
  apiFetch<Paginated<Supplier>>(`/suppliers${qs(filters)}`);

export const getSupplier = (id: string) =>
  apiFetch<SupplierDetail>(`/suppliers/${encodeURIComponent(id)}`);

export const getDashboardSummary = () => apiFetch<DashboardSummary>('/dashboard/summary');

export const listRiskCases = (filters: RiskCaseFilters = {}) =>
  apiFetch<Paginated<RiskCaseListItem>>(`/risk-cases${qs(filters)}`);

export const getRiskCase = (id: string) =>
  apiFetch<RiskCaseDetail>(`/risk-cases/${encodeURIComponent(id)}`);

/** PROPOSED (API_CONTRACT_CHANGES.md A): GET /risk-cases/{id}/impact-chain. */
export const getImpactChain = (id: string) =>
  apiFetch<ImpactChain>(`/risk-cases/${encodeURIComponent(id)}/impact-chain`);

export const simulateDisruption = (scenario: SimulateScenario | string) =>
  apiFetch<SimulateResult>('/demo/simulate-disruption', {
    method: 'POST',
    body: JSON.stringify(typeof scenario === 'string' ? { scenario } : scenario),
  });

/** Agent registry. Accepts a bare array or a paginated `{ results }` body (contract settles in S-06). */
// Kept on purpose (not used by the UI since R-14): the S-06 agent registry will use GET /agents.
export async function getAgents(): Promise<AgentSummary[]> {
  const r = await apiFetch<AgentSummary[] | Paginated<AgentSummary>>('/agents');
  return Array.isArray(r) ? r : r.results;
}
