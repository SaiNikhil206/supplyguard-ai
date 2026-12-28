import type {
  DashboardSummary,
  DisruptionEvent,
  EventType,
  MeResponse,
  Money,
  RiskCaseDetail,
  RiskCaseListItem,
  RiskCaseState,
  Role,
  Severity,
  Supplier,
  SupplierDetail,
} from '@/api/types';
import type { SimulateScenarioOption } from './scenarios';
import { scenarioOutcome } from './scenarioData';
import { auditRow, recordAuditEvents, resetAuditMock, type AuditRow } from './admin/audit';

export const TENANT = { id: 'TEN-ACME', name: 'Acme Manufacturing' };
export const DEMO_PASSWORD = 'demo123';

const inr = (amount: string): Money => ({ amount, currency: 'INR' });

export interface MockUser {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: Role;
  password: string;
}

export const users: MockUser[] = [
  { id: 'USR-1', username: 'admin', full_name: 'Asha Admin', email: 'admin@acme.example', role: 'ADMIN', password: DEMO_PASSWORD },
  { id: 'USR-2', username: 'manager', full_name: 'Pranav Procurement', email: 'manager@acme.example', role: 'PROCUREMENT_MANAGER', password: DEMO_PASSWORD },
  { id: 'USR-3', username: 'viewer', full_name: 'Vikram Viewer', email: 'viewer@acme.example', role: 'VIEWER', password: DEMO_PASSWORD },
];

/** Same flat shape as the real `GET /me` (accounts.MeSerializer). */
export function meFor(user: MockUser): MeResponse {
  return {
    id: user.id,
    email: user.email,
    name: user.full_name,
    role: user.role,
    tenant: TENANT,
  };
}

const sup = (
  n: number,
  name: string,
  country: string, // ISO-2
  category: string,
  status: Supplier['status'],
  risk_level: Supplier['risk_level'],
  open_po_count: number,
  otd: number,
): Supplier => ({
  id: `SUP-${1000 + n}`,
  name,
  country,
  category,
  status,
  risk_level,
  open_po_count,
  on_time_delivery_pct: otd,
});

export const suppliers: Supplier[] = [
  sup(1, 'Bharat Steelworks', 'IN', 'Raw Materials', 'ACTIVE', 'LOW', 4, 96),
  sup(2, 'Shenzhen Microtech', 'CN', 'Electronics', 'ACTIVE', 'MEDIUM', 6, 89),
  sup(3, 'Rhine Precision GmbH', 'DE', 'Machined Parts', 'ACTIVE', 'LOW', 3, 97),
  sup(4, 'Gujarat Polymers', 'IN', 'Plastics', 'ACTIVE', 'LOW', 5, 94),
  sup(5, 'Taipei Semiconductor', 'TW', 'Electronics', 'ACTIVE', 'HIGH', 7, 81),
  sup(6, 'Chennai Castings', 'IN', 'Castings', 'ACTIVE', 'MEDIUM', 4, 90),
  sup(7, 'Hanoi Textiles', 'VN', 'Packaging', 'ON_HOLD', 'MEDIUM', 2, 85),
  sup(8, 'Pune Forge & Motors', 'IN', 'Motors', 'ACTIVE', 'CRITICAL', 9, 72),
  sup(9, 'Lagos Logistics Co', 'NG', 'Logistics', 'ACTIVE', 'HIGH', 3, 78),
  sup(10, 'Osaka Bearings', 'JP', 'Bearings', 'ACTIVE', 'LOW', 5, 98),
  sup(11, 'Monterrey Wire & Cable', 'MX', 'Cabling', 'ACTIVE', 'MEDIUM', 4, 91),
  sup(12, 'Dhaka Fasteners', 'BD', 'Fasteners', 'INACTIVE', 'LOW', 0, 93),
];

export function supplierDetail(id: string): SupplierDetail | undefined {
  const s = suppliers.find((x) => x.id === id);
  if (!s) return undefined;
  const history = riskCaseList
    .filter((c) => c.supplier_id === id)
    .map((c) => ({
      event_id: `EVT-${c.id.slice(3)}`,
      event_type: c.event_type,
      severity: c.severity,
      event_time: c.created_at,
      description: c.title,
      risk_case_id: c.id,
    }));
  return {
    ...s,
    contact_email: `ops@${s.name.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
    kpis: {
      on_time_delivery_pct: s.on_time_delivery_pct,
      quality_pass_pct: null, // not returned by the API
      // expected_date - order_date averaged over the supplier's POs; null when it has none
      avg_lead_time_days: s.open_po_count === 0 ? null : 5 + (Number(s.id.slice(4)) % 9),
      open_po_value: inr(String(s.open_po_count * 1_250_000) + '.00'),
      disruptions_last_12m: history.length,
    },
    disruption_history: history,
  };
}

const rc = (
  n: number,
  status: RiskCaseState,
  severity: Severity,
  supplierN: number,
  event_type: EventType,
  title: string,
  risk_score: number,
  pos: number,
  exposure: string,
  created: string,
): RiskCaseListItem => ({
  id: `RC-${String(n).padStart(6, '0')}`,
  status,
  severity,
  supplier_id: `SUP-${1000 + supplierN}`,
  supplier_name: suppliers[supplierN - 1].name,
  event_type,
  title,
  risk_score,
  affected_po_count: pos,
  exposure: inr(exposure),
  created_at: created,
  updated_at: created,
});

export const riskCaseList: RiskCaseListItem[] = [
  rc(45, 'PENDING_APPROVAL', 'HIGH', 8, 'FACTORY_OUTAGE', 'Line 2 fire halts production at Pune Forge & Motors', 92, 3, '1250000.00', '2026-12-02T10:15:00Z'),
  rc(44, 'ANALYZING', 'MEDIUM', 5, 'SHIPMENT_DELAY', 'Port congestion delays Taipei Semiconductor shipment', 58, 2, '640000.00', '2026-12-01T16:40:00Z'),
  rc(43, 'RECOVERED', 'CRITICAL', 9, 'LOGISTICS_DISRUPTION', 'Road blockade stops Lagos Logistics trucks', 88, 4, '2100000.00', '2026-11-28T08:05:00Z'),
  rc(42, 'EXECUTION_FAILED', 'HIGH', 2, 'QUALITY_HOLD', 'Batch QH-77 on hold at Shenzhen Microtech', 74, 2, '480000.00', '2026-11-26T12:30:00Z'),
  rc(41, 'REJECTED', 'LOW', 6, 'CAPACITY_REDUCTION', 'Chennai Castings reduces capacity 10%', 31, 1, '95000.00', '2026-11-24T09:00:00Z'),
  rc(40, 'CLOSED', 'MEDIUM', 11, 'SHIPMENT_DELAY', 'Cable shipment from Monterrey delayed 3 days', 47, 2, '310000.00', '2026-11-20T14:20:00Z'),
];

/** Like the API: 30 days, each counting the cases CREATED that day, in any status. Ends 2 Dec 2026, or later with a newer case. */
function perDay(cases: RiskCaseListItem[], value: (c: RiskCaseListItem) => number) {
  const end = new Date(`${cases.reduce((d, c) => (c.created_at.slice(0, 10) > d ? c.created_at.slice(0, 10) : d), '2026-12-02')}T00:00:00Z`);
  return Array.from({ length: 30 }, (_, i) => {
    const d = new Date(end.getTime() - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date: d, value: cases.filter((c) => c.created_at.startsWith(d)).reduce((n, c) => n + value(c), 0) };
  });
}

/** Built per request, so a simulated disruption shows up in the hero too. */
export function buildDashboardSummary(cases: RiskCaseListItem[] = riskCaseList): DashboardSummary {
  const open = cases.filter((c) => !['RECOVERED', 'CLOSED', 'REJECTED'].includes(c.status));
  return {
    suppliers: suppliers.length,
    open_pos: suppliers.reduce((a, s) => a + s.open_po_count, 0),
    active_shipments: 23,
    exposure: inr(open.reduce((n, c) => n + Number(c.exposure.amount), 0).toFixed(2)),
    open_cases: open.length,
    recovered_value: inr('2100000.00'),
    exposure_trend: perDay(cases, (c) => Number(c.exposure.amount)),
    cases_trend: perDay(cases, () => 1),
  };
}

export const dashboardSummary: DashboardSummary = buildDashboardSummary();

const event45: DisruptionEvent = {
  event_id: 'EVT-000123',
  tenant_id: TENANT.id,
  supplier_id: 'SUP-1008',
  event_type: 'FACTORY_OUTAGE',
  severity: 'HIGH',
  event_time: '2026-12-02T10:15:00Z',
  expected_duration_hours: 48,
  description: 'Line 2 fire, production halted',
  source_system: 'supplier-portal',
  correlation_id: '6f1c2a54-8d3e-4b7a-9c10-5e2f7a1b3d90',
};

export const riskCaseDetail45: RiskCaseDetail = {
  ...riskCaseList[0],
  data_quality_flags: ['Inventory record missing for ITM-503 at WH-PUNE-2'],
  event: event45,
  affected_pos: [
    { po_id: 'PO-1001', item_id: 'ITM-501', item_name: 'BLDC Motor 24V', qty: 400, value: inr('560000.00'), due_date: '2026-12-03', days_late_estimate: 4, stock_cover_days: 2 },
    { po_id: 'PO-1002', item_id: 'ITM-502', item_name: 'Motor Housing', qty: 800, value: inr('420000.00'), due_date: '2026-12-06', days_late_estimate: 2, stock_cover_days: 5 },
    { po_id: 'PO-1003', item_id: 'ITM-503', item_name: 'Rotor Assembly', qty: 250, value: inr('270000.00'), due_date: '2026-12-10', days_late_estimate: 0, stock_cover_days: 9 },
  ],
  analysis: {
    risk_case_id: 'RC-000045',
    risk_level: 'HIGH',
    risk_score: 92,
    summary:
      'A fire at Pune Forge & Motors Line 2 halts production for about 48 hours. Three open POs worth INR 1,250,000 are exposed; PO-1001 is most urgent with only 2 days of stock cover.',
    affected_entities: [
      { type: 'SUPPLIER', id: 'SUP-1008' },
      { type: 'PO', id: 'PO-1001' },
      { type: 'PO', id: 'PO-1002' },
      { type: 'PO', id: 'PO-1003' },
    ],
    evidence: [
      { source: 'ERP', entity: 'PO-1001', field: 'due_date', item_id: 'ITM-501', value: '2026-12-03' },
      { source: 'ERP', entity: 'ITM-501', field: 'on_hand', location_id: 'WH-PUNE-1', value: 160 },
      { source: 'EVENT', entity: 'EVT-000123', field: 'expected_duration_hours', value: 48 },
    ],
    facts: [
      'Supplier SUP-1008 reported a Line 2 fire at 2026-12-02T10:15:00Z.',
      'PO-1001 (400 units BLDC Motor 24V) is due 2026-12-03.',
      'On-hand stock of ITM-501 is 160 units, about 2 days of cover.',
    ],
    estimates: [
      { statement: 'PO-1001 will arrive about 4 days late.', basis: '48h outage plus 2 days restart and transit time' },
    ],
    assumptions: ['Outage duration equals the reported 48 hours.', 'Other supplier lines are unaffected.'],
    missing_data: ['Supplier capacity after restart not provided', 'Customer penalty terms for late delivery'],
    confidence: 'MEDIUM',
  },
  recommendations: [
    {
      id: 'REC-000101',
      rank: 1,
      round: 1,
      status: 'PENDING',
      unsupported: false,
      option_type: 'ALTERNATE_SUPPLIER',
      proposed_action: { po_id: 'PO-1001', change: { supplier_id: 'SUP-1003', qty: 400 } },
      action_steps: ['Raise replacement PO with Rhine Precision GmbH', 'Cancel PO-1001 at SUP-1008', 'Notify production planning'],
      estimated_lead_time_days: 2,
      estimated_cost_delta: inr('33600.00'),
      trade_offs: ['Unit price 6% higher', 'New supplier onboarding checks already complete'],
      evidence: [{ source: 'ERP', entity: 'SUP-1003', field: 'unit_price', value: '84.00' }],
      assumptions: ['SUP-1003 has capacity for 400 units'],
      data_gaps: [],
    },
    {
      id: 'REC-000102',
      rank: 2,
      round: 1,
      status: 'PENDING',
      unsupported: false,
      option_type: 'INVENTORY_TRANSFER',
      proposed_action: { po_id: 'PO-1001', change: { item_id: 'ITM-501', from_location_id: 'WH-PUNE-2', to_location_id: 'WH-PUNE-1', qty: 120 } },
      action_steps: ['Transfer 120 units from WH-PUNE-2', 'Re-plan remaining 280 units'],
      estimated_lead_time_days: 1,
      estimated_cost_delta: inr('9000.00'),
      trade_offs: ['Covers only 30% of the order'],
      evidence: [{ source: 'ERP', entity: 'ITM-501', field: 'on_hand', location_id: 'WH-PUNE-2', value: 120 }],
      assumptions: [],
      data_gaps: ['Safety stock policy for WH-PUNE-2 unknown'],
    },
    {
      id: 'REC-000103',
      rank: 3,
      round: 1,
      status: 'PENDING',
      unsupported: false,
      option_type: 'REVISED_SCHEDULE',
      proposed_action: { po_id: 'PO-1001', change: { expected_date: '2026-12-07' } },
      action_steps: ['Agree revised delivery date with supplier'],
      estimated_lead_time_days: 4,
      estimated_cost_delta: inr('0.00'),
      trade_offs: ['Production line idle for roughly 2 days'],
      evidence: [{ source: 'ERP', entity: 'PO-1001', field: 'due_date', item_id: 'ITM-501', value: '2026-12-03' }],
      assumptions: ['Supplier honours the revised date'],
      data_gaps: [],
    },
    {
      id: 'REC-000104',
      rank: 4,
      round: 1,
      status: 'PENDING',
      unsupported: true,
      unsupported_reasons: [
        { code: 'MISSING_DATA', message: 'Alternate supplier lead time and unit price for ITM-502 are not in the ERP data.' },
      ],
      option_type: 'SPLIT_ORDER',
      proposed_action: { po_id: 'PO-1002', change: { supplier_id: 'SUP-1003', qty: 300 } },
      action_steps: ['Move 300 units of PO-1002 to Rhine Precision GmbH'],
      estimated_lead_time_days: null,
      estimated_cost_delta: null,
      trade_offs: ['Splits the order across two suppliers'],
      evidence: [{ source: 'ERP', entity: 'PO-1002', field: 'qty', item_id: 'ITM-502', value: 800 }],
      assumptions: [],
      data_gaps: ['Alternate supplier lead time and unit price for ITM-502 not provided'],
    },
    {
      // Supported by the backend but with no estimate: it can be rejected or sent back, not approved.
      id: 'REC-000105',
      rank: 5,
      round: 1,
      status: 'PENDING',
      unsupported: false,
      option_type: 'INVENTORY_TRANSFER',
      proposed_action: { po_id: 'PO-1002', change: { item_id: 'ITM-502', from_location_id: 'WH-PUNE-2', to_location_id: 'WH-PUNE-1', qty: 200 } },
      action_steps: ['Transfer 200 units of ITM-502 from WH-PUNE-2'],
      estimated_lead_time_days: null,
      estimated_cost_delta: null,
      trade_offs: ['Lowers cover at WH-PUNE-2'],
      evidence: [{ source: 'ERP', entity: 'ITM-502', field: 'on_hand', location_id: 'WH-PUNE-2', value: 200 }],
      assumptions: [],
      data_gaps: ['Transfer time and freight cost from WH-PUNE-2 not provided'],
    },
  ],
  no_viable_option_reason: null,
  approvals: [],
  executions: [],
  timeline: [
    { at: '2026-12-02T10:15:00Z', actor: 'SYSTEM', action: 'event.received', detail: '' },
    { at: '2026-12-02T10:15:01Z', actor: 'SYSTEM', action: 'risk_case.status_changed', detail: 'RECEIVED -> ANALYZING' },
    { at: '2026-12-02T10:15:02Z', actor: 'SYSTEM', action: 'risk_case.created', detail: '' },
    { at: '2026-12-02T10:16:05Z', actor: 'SYSTEM', action: 'risk_case.status_changed', detail: 'ANALYZING -> RECOMMENDATION_READY' },
    { at: '2026-12-02T10:16:41Z', actor: 'SYSTEM', action: 'risk_case.status_changed', detail: 'RECOMMENDATION_READY -> PENDING_APPROVAL' },
  ],
};

/** Detail for any case id: RC-000045 is the full one, others are derived stubs. */
export function riskCaseDetail(id: string): RiskCaseDetail | undefined {
  const simulated = simulatedDetails.get(id);
  if (simulated) return simulated;
  if (id === 'RC-000045') return riskCaseDetail45;
  const item = riskCaseList.find((c) => c.id === id);
  if (!item) return undefined;
  return {
    ...item,
    event: {
      ...event45,
      event_id: `EVT-${id.slice(3)}`,
      supplier_id: item.supplier_id,
      event_type: item.event_type,
      severity: item.severity,
      event_time: item.created_at,
      description: item.title,
    },
    affected_pos: [],
    no_viable_option_reason: null,
    analysis: null,
    recommendations: [],
    approvals: [],
    executions: [],
    timeline: [{ at: item.created_at, actor: 'SYSTEM', action: 'risk_case.created', detail: '' }],
  };
}

// ---- Stateful simulate-disruption (R-04) ----
const initialCases = [...riskCaseList];
const simulatedDetails = new Map<string, RiskCaseDetail>();
const simTimers = new Set<ReturnType<typeof setTimeout>>();
let nextCaseNumber = 46;

export const ANALYZING_DELAY_MS = 1500;
/** RECEIVED -> ANALYZING at 1.5 s, -> RECOMMENDATION_READY at 3 s, -> PENDING_APPROVAL at 4 s (scenario 4 stops at RECOMMENDATION_READY). */
export const RECOMMENDATION_DELAY_MS = 3000;
export const PENDING_APPROVAL_DELAY_MS = 4000;

/** Adds a RECEIVED case (newest first) for the scenario and walks it through the lifecycle in about 4 s. */
export function addSimulatedCase(scenario: SimulateScenarioOption): { caseId: string; eventId: string } {
  const n = nextCaseNumber++;
  const id = `RC-${String(n).padStart(6, '0')}`;
  const eventId = `EVT-${String(900000 + n)}`;
  const correlationId = crypto.randomUUID(); // one per case: an audit trace never mixes two cases
  const now = new Date().toISOString();
  const outcome = scenarioOutcome(scenario, n, eventId);
  const known = suppliers.find((s) => s.id === scenario.supplier_id);
  const item: RiskCaseListItem = {
    id,
    status: 'RECEIVED',
    severity: scenario.severity,
    supplier_id: scenario.supplier_id,
    supplier_name: known?.name ?? outcome.supplier_name,
    event_type: scenario.event_type,
    title: `${scenario.label}`,
    risk_score: 0,
    affected_po_count: 0,
    exposure: inr(scenario.exposure),
    created_at: now,
    updated_at: now,
  };
  riskCaseList.unshift(item);
  simulatedDetails.set(id, {
    ...item,
    event: {
      ...event45,
      event_id: eventId,
      supplier_id: item.supplier_id,
      event_type: scenario.event_type,
      severity: scenario.severity,
      event_time: now,
      description: item.title,
      correlation_id: correlationId,
    },
    affected_pos: [],
    analysis: null,
    recommendations: [],
    no_viable_option_reason: null,
    approvals: [],
    executions: [],
    timeline: [{ at: now, actor: 'SYSTEM', action: 'event.received', detail: '' }],
  });
  recordAuditEvents([auditRow(now, 'SYSTEM', 'event.received', 'DisruptionEvent', eventId, correlationId, { reason: scenario.label })]);

  /** Moves the case to `to` after `delayMs`, applying `patch` to the detail and mirroring it on the list row. */
  const advance = (delayMs: number, to: RiskCaseState, patch: Partial<RiskCaseDetail>, audit: AuditRow[]) => {
    const timer = setTimeout(() => {
      simTimers.delete(timer);
      const current = simulatedDetails.get(id);
      if (!current) return;
      const at = new Date().toISOString();
      const next: RiskCaseDetail = {
        ...current,
        ...patch,
        status: to,
        updated_at: at,
        timeline: [
          ...current.timeline,
          ...(to === 'ANALYZING' ? [{ at, actor: 'SYSTEM', action: 'risk_case.created', detail: '' }] : []),
          { at, actor: 'SYSTEM', action: 'risk_case.status_changed', detail: `${current.status} -> ${to}` },
        ],
      };
      simulatedDetails.set(id, next);
      item.status = to;
      item.updated_at = at;
      item.risk_score = next.risk_score;
      item.affected_po_count = next.affected_po_count;
      recordAuditEvents(audit.map((r) => ({ ...r, timestamp: at })));
    }, delayMs);
    simTimers.add(timer);
  };
  const ts = ''; // audit rows get their real timestamp when the step fires
  const change = (from: RiskCaseState, to: RiskCaseState) =>
    auditRow(ts, 'SYSTEM', 'risk_case.status_changed', 'RiskCase', id, correlationId, { from, to });

  advance(ANALYZING_DELAY_MS, 'ANALYZING', {}, [
    auditRow(ts, 'SYSTEM', 'risk_case.created', 'RiskCase', id, correlationId, { affected_po_count: outcome.affected_pos.length }),
    change('RECEIVED', 'ANALYZING'),
  ]);
  advance(
    RECOMMENDATION_DELAY_MS,
    'RECOMMENDATION_READY',
    {
      risk_score: outcome.analysis.risk_score,
      affected_po_count: outcome.affected_pos.length,
      data_quality_flags: outcome.data_quality_flags,
      affected_pos: outcome.affected_pos,
      analysis: { ...outcome.analysis, risk_case_id: id },
      recommendations: outcome.recommendations,
      no_viable_option_reason: outcome.no_viable_option_reason,
    },
    [
      auditRow(ts, 'SYSTEM', 'analysis.recorded', 'RiskCase', id, correlationId, { risk_score: outcome.analysis.risk_score }),
      change('ANALYZING', 'RECOMMENDATION_READY'),
    ],
  );
  // No approvable option (scenario 4): the case stays at RECOMMENDATION_READY with the reason shown, never PENDING_APPROVAL.
  if (outcome.recommendations.length > 0) {
    advance(PENDING_APPROVAL_DELAY_MS, 'PENDING_APPROVAL', {}, [change('RECOMMENDATION_READY', 'PENDING_APPROVAL')]);
  }
  return { caseId: id, eventId };
}

/** Restores the fixture list and drops simulated cases/timers (called after every test). */
export function resetMockState(): void {
  simTimers.forEach(clearTimeout);
  simTimers.clear();
  simulatedDetails.clear();
  resetAuditMock();
  riskCaseList.splice(0, riskCaseList.length, ...initialCases.map((c) => ({ ...c })));
  nextCaseNumber = 46;
}
