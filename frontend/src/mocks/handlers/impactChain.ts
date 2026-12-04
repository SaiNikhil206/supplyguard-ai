import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ImpactChain, ImpactChainNode, ImpactNodeStatus, Money, RiskCaseDetail } from '@/api/types';
import { riskCaseDetail } from '../fixtures';

/** R-23 mock: GET /api/v1/risk-cases/{id}/impact-chain (PROPOSED, API_CONTRACT_CHANGES.md A). Derived from the mock case. */
const API = '*/api/v1';

// Mock ERP has no item->location link in AffectedPO; this table mirrors the case fixture evidence.
const LOCATION_BY_ITEM: Record<string, string> = { 'ITM-501': 'WH-PUNE-1', 'ITM-502': 'WH-PUNE-1', 'ITM-503': 'WH-PUNE-2' };
const UNKNOWN_LOCATIONS = new Set(['WH-PUNE-2']); // inventory record missing -> exposure null

const money = (n: number, currency: string): Money => ({ amount: n.toFixed(2), currency });

export function buildImpactChain(d: RiskCaseDetail): ImpactChain {
  const cur = d.exposure.currency;
  const nodes: ImpactChainNode[] = [];
  const eventId = d.event.event_id;
  const supplierId = d.supplier_id;
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  const poVals = d.affected_pos.map((p) => Number(p.value.amount));

  nodes.push({ id: eventId, level: 'EVENT', label: d.event.description, parent_ids: [], exposure: money(sum(poVals), cur), status: 'AT_RISK', meta: {} });
  nodes.push({ id: supplierId, level: 'SUPPLIER', label: d.supplier_name ?? supplierId, parent_ids: [eventId], exposure: money(sum(poVals), cur), status: 'AT_RISK', meta: {} });

  for (const p of d.affected_pos) {
    const status: ImpactNodeStatus =
      p.stock_cover_days == null ? 'UNKNOWN' : p.stock_cover_days < p.days_late_estimate ? 'SHORTAGE' : p.days_late_estimate > 0 ? 'AT_RISK' : 'OK';
    const meta = { due_date: p.due_date, estimated_delay_days: p.days_late_estimate, inventory_coverage_days: p.stock_cover_days };
    nodes.push({ id: p.po_id, level: 'PURCHASE_ORDER', label: p.po_id, parent_ids: [supplierId], exposure: p.value, status, meta });
    nodes.push({ id: p.item_id, level: 'ITEM', label: p.item_name, parent_ids: [p.po_id], exposure: p.value, status, meta });
  }
  const locs = new Map<string, number[]>();
  for (const p of d.affected_pos) {
    const loc = LOCATION_BY_ITEM[p.item_id];
    if (loc) locs.set(loc, [...(locs.get(loc) ?? []), Number(p.value.amount)]);
  }
  for (const [loc, vals] of locs) {
    const items = d.affected_pos.filter((p) => LOCATION_BY_ITEM[p.item_id] === loc).map((p) => p.item_id);
    const unknown = UNKNOWN_LOCATIONS.has(loc);
    nodes.push({ id: loc, level: 'LOCATION', label: loc, parent_ids: items, exposure: unknown ? null : money(sum(vals), cur), status: unknown ? 'UNKNOWN' : 'AT_RISK', meta: {} });
  }

  return {
    case_id: d.id,
    generated_at: d.updated_at,
    total_exposure: d.exposure,
    levels: [
      { level: 'EVENT', available: true, unavailable_reason: null },
      { level: 'SUPPLIER', available: true, unavailable_reason: null },
      { level: 'PURCHASE_ORDER', available: true, unavailable_reason: null },
      { level: 'ITEM', available: true, unavailable_reason: null },
      { level: 'LOCATION', available: nodes.some((n) => n.level === 'LOCATION'), unavailable_reason: null },
      { level: 'CUSTOMER_ORDER', available: false, unavailable_reason: 'No customer order data in the ERP.' },
    ],
    nodes,
  };
}

export const impactChainHandlers: HttpHandler[] = [
  http.get(`${API}/risk-cases/:id/impact-chain`, ({ params }) => {
    const detail = riskCaseDetail(String(params.id));
    if (!detail) {
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: `Risk case ${params.id} not found.`, details: {}, correlation_id: crypto.randomUUID() } },
        { status: 404 },
      );
    }
    return HttpResponse.json(buildImpactChain(detail));
  }),
];
