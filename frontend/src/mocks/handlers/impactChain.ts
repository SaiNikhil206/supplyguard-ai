import { http, HttpResponse, type HttpHandler } from 'msw';
import type { AffectedPO, ImpactChain, ImpactChainLevel, ImpactChainNode, ImpactLevel, ImpactNodeStatus, Money, RiskCaseDetail } from '@/api/types';
import { riskCaseDetail, suppliers } from '../fixtures';

/** R-23 mock: GET /api/v1/risk-cases/{id}/impact-chain (API_CONTRACT_CHANGES.md A). Derived from the mock case. */
const API = '*/api/v1';

// AffectedPO has no item->location link: these rows (several per item allowed) stand in for the case's `impact.inventory_coverage`.
// coverage_days null = no demand data for the item at that location.
const INVENTORY_COVERAGE: { item_id: string; location_id: string; available_qty: number; coverage_days: string | null }[] = [
  { item_id: 'ITM-501', location_id: 'WH-PUNE-1', available_qty: 160, coverage_days: '2.00' },
  { item_id: 'ITM-502', location_id: 'WH-PUNE-1', available_qty: 500, coverage_days: '5.00' },
  { item_id: 'ITM-503', location_id: 'WH-PUNE-1', available_qty: 90, coverage_days: '9.00' },
  { item_id: 'ITM-503', location_id: 'WH-PUNE-2', available_qty: 0, coverage_days: null },
];
const CUSTOMER_ORDER_REASON = 'no customer-order data in the ERP model';
const SEVERITY: Record<ImpactNodeStatus, number> = { SHORTAGE: 3, AT_RISK: 2, UNKNOWN: 1, OK: 0 };

const money = (n: number, currency: string): Money => ({ amount: n.toFixed(2), currency });
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const worst = (xs: ImpactNodeStatus[]): ImpactNodeStatus =>
  xs.length ? xs.reduce((a, b) => (SEVERITY[b] > SEVERITY[a] ? b : a)) : 'UNKNOWN';

const rowStatus = (p: AffectedPO): ImpactNodeStatus =>
  p.shortage ? 'SHORTAGE' : p.stock_cover_days == null ? 'UNKNOWN' : p.stock_cover_days >= p.days_late_estimate ? 'OK' : 'AT_RISK';

function summaryMeta(rows: AffectedPO[]) {
  const covs = rows.flatMap((r) => (r.stock_cover_days == null ? [] : [r.stock_cover_days]));
  return {
    due_date: rows.map((r) => r.due_date).sort()[0],
    estimated_delay_days: Math.max(...rows.map((r) => r.days_late_estimate)).toFixed(2),
    inventory_coverage_days: covs.length ? Math.min(...covs).toFixed(2) : null,
  };
}

function exposureOf(rows: AffectedPO[], currency: string): { exposure: Money | null; missing: string[] } {
  return rows.some((r) => r.value.currency !== currency)
    ? { exposure: null, missing: ['exposure (mixed currency)'] }
    : { exposure: money(sum(rows.map((r) => Number(r.value.amount))), currency), missing: [] };
}

function groupBy(rows: AffectedPO[], key: 'po_id' | 'item_id'): [string, AffectedPO[]][] {
  const out = new Map<string, AffectedPO[]>();
  for (const r of rows) out.set(r[key], [...(out.get(r[key]) ?? []), r]);
  return [...out].sort(([a], [b]) => a.localeCompare(b));
}

const level = (name: ImpactLevel, nodes: ImpactChainNode[], reason: string | null = null): ImpactChainLevel => ({
  level: name,
  available: reason === null,
  unavailable_reason: reason,
  nodes,
});

/** Mirrors `backend/apps/portal/impact_chain.py`. */
export function buildImpactChain(d: RiskCaseDetail): ImpactChain {
  const cur = d.exposure.currency;
  const rows = d.affected_pos;
  const eventId = d.event.event_id;
  const supplierId = d.supplier_id;
  const node = (
    id: string,
    nodeLevel: ImpactLevel,
    label: string,
    parent_ids: string[],
    exposure: Money | null,
    status: ImpactNodeStatus,
    missing: string[] = [],
    meta: ImpactChainNode['meta'] = {},
  ): ImpactChainNode => ({ id, level: nodeLevel, label, link_id: id, parent_ids, exposure, status, missing, meta });

  const poNodes = groupBy(rows, 'po_id').map(([poId, rs]) => {
    const { exposure, missing } = exposureOf(rs, cur);
    return node(poId, 'PURCHASE_ORDER', poId, [supplierId || eventId], exposure, worst(rs.map(rowStatus)), missing, summaryMeta(rs));
  });
  const itemNodes = groupBy(rows, 'item_id').map(([itemId, rs]) => {
    const { exposure, missing } = exposureOf(rs, cur);
    const name = rs.find((r) => r.item_name)?.item_name;
    const parents = [...new Set(rs.map((r) => r.po_id))].sort();
    const meta = { ...summaryMeta(rs), affected_qty: sum(rs.map((r) => r.qty)) };
    return node(itemId, 'ITEM', name || itemId, parents, exposure, worst(rs.map(rowStatus)), name ? missing : [...missing, 'item_name'], meta);
  });

  // EVENT / SUPPLIER roll up the PO level: worst status, summed exposure.
  const descStatus = worst(poNodes.map((n) => n.status));
  const known = poNodes.length > 0 && poNodes.every((n) => n.exposure !== null);
  const descExposure = known ? money(sum(poNodes.map((n) => Number(n.exposure?.amount))), cur) : null;
  const descMissing = known ? [] : ['exposure (descendant data missing)'];
  const eventNode = node(eventId, 'EVENT', d.title || d.event.event_type, [], descExposure, descStatus, descMissing, {
    event_type: d.event.event_type,
    severity: d.event.severity,
  });
  const supplierNodes = supplierId
    ? [
        node(supplierId, 'SUPPLIER', d.supplier_name ?? supplierId, [eventId], descExposure, descStatus, descMissing, {
          country: suppliers.find((s) => s.id === supplierId)?.country ?? null,
        }),
      ]
    : [];

  // One node per location holding an affected item; exposure is not apportioned by location.
  const itemIds = new Set(rows.map((r) => r.item_id));
  const byLocation = new Map<string, typeof INVENTORY_COVERAGE>();
  for (const c of INVENTORY_COVERAGE.filter((x) => itemIds.has(x.item_id))) {
    byLocation.set(c.location_id, [...(byLocation.get(c.location_id) ?? []), c]);
  }
  const locationNodes = [...byLocation]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([loc, cov]) => {
      const items = [...new Set(cov.map((c) => c.item_id))].sort();
      const available = sum(cov.map((c) => c.available_qty));
      const days = cov.flatMap((c) => (c.coverage_days == null ? [] : [c.coverage_days])).sort((a, b) => Number(b) - Number(a));
      const status: ImpactNodeStatus = days.length === 0 ? 'UNKNOWN' : available <= 0 ? 'SHORTAGE' : 'OK';
      const missing = ['exposure (not apportioned by location)', ...(days.length ? [] : ['coverage_days (no demand data)'])];
      const meta = { available_qty: available, inventory_coverage_days: days[0] ?? null };
      return node(loc, 'LOCATION', loc, items, null, status, missing, meta);
    });

  const nodeSum = sum(rows.filter((r) => r.value.currency === cur).map((r) => Number(r.value.amount)));
  const total = Number(d.exposure.amount);
  const noRows = rows.length ? null : 'no affected purchase orders on this case';
  return {
    case_id: d.id,
    generated_at: d.updated_at,
    total_exposure: d.exposure,
    exposure_check: {
      matches: Math.abs(total - nodeSum) < 0.005,
      node_sum: money(nodeSum, cur),
      gap: money(total - nodeSum, cur),
    },
    levels: [
      level('EVENT', [eventNode]),
      level('SUPPLIER', supplierNodes, supplierNodes.length ? null : 'case has no matched supplier'),
      level('PURCHASE_ORDER', poNodes, noRows),
      level('ITEM', itemNodes, noRows),
      level('LOCATION', locationNodes, locationNodes.length ? null : 'no inventory-by-location data on this case'),
      level('CUSTOMER_ORDER', [], CUSTOMER_ORDER_REASON),
    ],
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
