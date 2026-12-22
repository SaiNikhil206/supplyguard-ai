import type { AffectedPO, EvidenceRef, Money, Recommendation, RiskAnalysis, Severity } from '@/api/types';
import type { SimulateScenarioOption } from './scenarios';

/** Mock-only analysis outcome for a simulated disruption (what the AI + impact engine would produce). */
export interface ScenarioOutcome {
  /** Display name when the scenario supplier is not in the supplier fixtures. */
  supplier_name: string;
  affected_pos: AffectedPO[];
  analysis: Omit<RiskAnalysis, 'risk_case_id'>;
  recommendations: Recommendation[];
  no_viable_option_reason: string | null;
  data_quality_flags: string[];
}

const inr = (amount: string): Money => ({ amount, currency: 'INR' });
const SCORE: Record<Severity, number> = { LOW: 30, MEDIUM: 52, HIGH: 78, CRITICAL: 91 };

const po = (
  po_id: string,
  item_id: string,
  item_name: string,
  qty: number,
  value: string,
  due_date: string,
  late: number,
  cover: number | null,
): AffectedPO => ({ po_id, item_id, item_name, qty, value: inr(value), due_date, days_late_estimate: late, stock_cover_days: cover });

type RecInput = Omit<Recommendation, 'id' | 'rank' | 'round' | 'status'>;
const rec = (id: (rank: number) => string, rank: number, r: RecInput): Recommendation => ({
  id: id(rank),
  rank,
  round: 1,
  status: 'PENDING',
  ...r,
});

const ev = (
  source: EvidenceRef['source'],
  entity: string,
  field: string,
  value: EvidenceRef['value'],
  extra: Partial<EvidenceRef> = {},
): EvidenceRef => ({ source, entity, field, value, ...extra });

/** Builds the outcome for a scenario; `caseNumber` keeps recommendation ids unique per simulated case. */
export function scenarioOutcome(scenario: SimulateScenarioOption, caseNumber: number, eventId: string): ScenarioOutcome {
  const recId = (rank: number) => `REC-${String(caseNumber * 10 + rank).padStart(6, '0')}`;
  const sup = scenario.supplier_id;
  const score = SCORE[scenario.severity];

  switch (scenario.name) {
    case 'tc01_valid_event':
      return {
        supplier_name: 'Kolkata Alloy Works',
        data_quality_flags: [],
        affected_pos: [po('PO-2101', 'ITM-611', 'Alloy Bracket', 1200, '310312.00', '2026-12-12', 3, 6)],
        analysis: {
          risk_level: scenario.severity,
          risk_score: score,
          summary: `A failed incoming QC batch puts shipments from ${sup} on hold. One open PO worth INR 310,312 is exposed with about 6 days of stock cover.`,
          affected_entities: [
            { type: 'SUPPLIER', id: sup },
            { type: 'PO', id: 'PO-2101' },
          ],
          evidence: [ev('EVENT', eventId, 'event_type', 'QUALITY_HOLD'), ev('ERP', 'PO-2101', 'due_date', '2026-12-12', { item_id: 'ITM-611' })],
          facts: [
            `Supplier ${sup} reported a quality hold on the latest batch.`,
            'PO-2101 (1,200 units Alloy Bracket) is due 2026-12-12.',
            'On-hand stock covers about 6 days of demand.',
          ],
          estimates: [{ statement: 'PO-2101 will arrive about 3 days late.', basis: 'Re-inspection and rework of the held batch takes roughly 3 days' }],
          assumptions: ['Only the held batch is affected.', 'Re-inspection passes at the first attempt.'],
          missing_data: ['Defect rate of the held batch', 'Supplier rework capacity this week'],
          confidence: 'MEDIUM',
        },
        recommendations: [
          rec(recId, 1, {
            option_type: 'REVISED_SCHEDULE',
            proposed_action: { po_id: 'PO-2101', change: { expected_date: '2026-12-15' } },
            action_steps: ['Agree a revised delivery date after re-inspection', 'Notify production planning'],
            estimated_lead_time_days: 3,
            estimated_cost_delta: inr('0.00'),
            trade_offs: ['Stock cover (6 days) absorbs most of the delay'],
            evidence: [ev('ERP', 'PO-2101', 'due_date', '2026-12-12', { item_id: 'ITM-611' })],
            assumptions: ['Supplier honours the revised date'],
            data_gaps: [],
          }),
          rec(recId, 2, {
            option_type: 'ALTERNATE_SUPPLIER',
            proposed_action: { po_id: 'PO-2101', change: { supplier_id: 'SUP-1001', qty: 1200 } },
            action_steps: ['Raise a replacement PO with Bharat Steelworks', 'Cancel PO-2101 at the held supplier'],
            estimated_lead_time_days: 5,
            estimated_cost_delta: inr('18600.00'),
            trade_offs: ['Unit price about 6% higher', 'Longer lead time than waiting for rework'],
            evidence: [ev('ERP', 'SUP-1001', 'unit_price', '262.00')],
            assumptions: ['SUP-1001 has capacity for 1,200 units'],
            data_gaps: [],
          }),
        ],
        no_viable_option_reason: null,
      };

    case 'tc03_multiple_open_pos':
      return {
        supplier_name: 'Jamshedpur Foundry Ltd',
        data_quality_flags: ['Inventory record missing for ITM-724 at WH-PUNE-2'],
        affected_pos: [
          po('PO-2201', 'ITM-721', 'Cast Flange', 600, '150000.00', '2026-12-09', 6, 3),
          po('PO-2202', 'ITM-722', 'Gear Housing', 300, '120000.00', '2026-12-11', 5, 4),
          po('PO-2203', 'ITM-723', 'Pump Casing', 200, '110000.00', '2026-12-14', 3, 7),
          po('PO-2204', 'ITM-724', 'Valve Body', 400, '90000.00', '2026-12-17', 2, null),
          po('PO-2205', 'ITM-725', 'Counterweight', 150, '67649.00', '2026-12-22', 0, 12),
        ],
        analysis: {
          risk_level: scenario.severity,
          risk_score: score,
          summary: `A furnace failure at ${sup} takes the casting line down for about 72 hours. Five open POs worth INR 537,649 are exposed; PO-2201 is most urgent with 3 days of stock cover.`,
          affected_entities: [
            { type: 'SUPPLIER', id: sup },
            ...['PO-2201', 'PO-2202', 'PO-2203', 'PO-2204', 'PO-2205'].map((id) => ({ type: 'PO' as const, id })),
          ],
          evidence: [ev('EVENT', eventId, 'expected_duration_hours', 72), ev('ERP', 'PO-2201', 'due_date', '2026-12-09', { item_id: 'ITM-721' })],
          facts: [
            `Supplier ${sup} reported a furnace failure; the casting line is down.`,
            'Five open POs are due within the next three weeks.',
            'PO-2201 has only 3 days of stock cover.',
          ],
          estimates: [{ statement: 'PO-2201 will arrive about 6 days late.', basis: '72h outage plus 3 days of re-heating, casting and transit' }],
          assumptions: ['Outage lasts the reported 72 hours.', 'Other foundry lines are unaffected.'],
          missing_data: ['Stock level of ITM-724 at WH-PUNE-2', 'Alternate foundry capacity for large castings'],
          confidence: 'MEDIUM',
        },
        recommendations: [
          rec(recId, 1, {
            option_type: 'ALTERNATE_SUPPLIER',
            proposed_action: { po_id: 'PO-2201', change: { supplier_id: 'SUP-1006', qty: 600 } },
            action_steps: ['Raise replacement PO with Chennai Castings', 'Cancel PO-2201 at the failed foundry', 'Notify production planning'],
            estimated_lead_time_days: 4,
            estimated_cost_delta: inr('24000.00'),
            trade_offs: ['Unit price 16% higher', 'Covers the most urgent PO only'],
            evidence: [ev('ERP', 'SUP-1006', 'unit_price', '290.00')],
            assumptions: ['SUP-1006 has capacity for 600 units'],
            data_gaps: [],
          }),
          rec(recId, 2, {
            option_type: 'SPLIT_ORDER',
            proposed_action: { po_id: 'PO-2202', change: { supplier_id: 'SUP-1006', qty: 150 } },
            action_steps: ['Move 150 units of PO-2202 to Chennai Castings', 'Keep the remainder with the original supplier'],
            estimated_lead_time_days: 5,
            estimated_cost_delta: inr('9800.00'),
            trade_offs: ['Splits the order across two suppliers'],
            evidence: [ev('ERP', 'PO-2202', 'qty', 300, { item_id: 'ITM-722' })],
            assumptions: [],
            data_gaps: [],
          }),
          rec(recId, 3, {
            option_type: 'REVISED_SCHEDULE',
            proposed_action: { po_id: 'PO-2203', change: { expected_date: '2026-12-18' } },
            action_steps: ['Agree revised delivery date with the supplier'],
            estimated_lead_time_days: 4,
            estimated_cost_delta: inr('0.00'),
            trade_offs: ['Stock cover (7 days) absorbs the delay'],
            evidence: [ev('ERP', 'PO-2203', 'due_date', '2026-12-14', { item_id: 'ITM-723' })],
            assumptions: ['Supplier honours the revised date'],
            data_gaps: [],
          }),
          rec(recId, 4, {
            unsupported: true,
            unsupported_reasons: [{ code: 'MISSING_DATA', message: 'Stock level of ITM-724 at WH-PUNE-2 is not in the ERP data.' }],
            option_type: 'INVENTORY_TRANSFER',
            proposed_action: {
              po_id: 'PO-2204',
              change: { item_id: 'ITM-724', from_location_id: 'WH-PUNE-2', to_location_id: 'WH-PUNE-1', qty: 100 },
            },
            action_steps: ['Transfer 100 units from WH-PUNE-2'],
            estimated_lead_time_days: null,
            estimated_cost_delta: null,
            trade_offs: ['Depends on stock that is not recorded'],
            evidence: [ev('ERP', 'ITM-724', 'on_hand', null, { location_id: 'WH-PUNE-2' })],
            assumptions: [],
            data_gaps: ['Stock level of ITM-724 at WH-PUNE-2 not provided'],
          }),
        ],
        no_viable_option_reason: null,
      };

    case 'tc05_no_alternates':
      return {
        supplier_name: 'Hyderabad Cleanroom Devices',
        data_quality_flags: [],
        affected_pos: [po('PO-2401', 'ITM-941', 'Sterile Sensor Module', 500, '474384.00', '2026-12-15', 9, 4)],
        analysis: {
          risk_level: scenario.severity,
          risk_score: score,
          summary: `Clean-room contamination at ${sup} halts production for about 96 hours. One open PO worth INR 474,384 is exposed and no validated alternate supplier exists.`,
          affected_entities: [
            { type: 'SUPPLIER', id: sup },
            { type: 'PO', id: 'PO-2401' },
          ],
          evidence: [ev('EVENT', eventId, 'expected_duration_hours', 96), ev('ERP', 'PO-2401', 'due_date', '2026-12-15', { item_id: 'ITM-941' })],
          facts: [
            `Supplier ${sup} reported clean-room contamination.`,
            'PO-2401 (500 units Sterile Sensor Module) is due 2026-12-15.',
            'No other validated supplier is listed for ITM-941.',
          ],
          estimates: [{ statement: 'PO-2401 will arrive about 9 days late.', basis: '96h outage plus re-certification of the clean room' }],
          assumptions: ['Outage lasts the reported 96 hours.'],
          missing_data: ['Re-certification timeline', 'Any qualified alternate supplier for ITM-941'],
          confidence: 'LOW',
        },
        recommendations: [],
        no_viable_option_reason:
          'No validated alternate supplier exists for ITM-941 and stock cover (4 days) is below the delay. No approvable recovery option is supported by the data; escalate to supplier management.',
      };

    case 'demo':
    default:
      return {
        supplier_name: 'Pune Forge & Motors',
        data_quality_flags: [],
        affected_pos: [
          po('PO-3001', 'ITM-501', 'BLDC Motor 24V', 300, '300000.00', '2026-12-10', 4, 2),
          po('PO-3002', 'ITM-502', 'Motor Housing', 500, '191400.00', '2026-12-14', 2, 5),
        ],
        analysis: {
          risk_level: scenario.severity,
          risk_score: score,
          summary: `A fire at ${sup} Line 2 halts production for about 48 hours. Two open POs worth INR 491,400 are exposed; PO-3001 is most urgent with only 2 days of stock cover.`,
          affected_entities: [
            { type: 'SUPPLIER', id: sup },
            { type: 'PO', id: 'PO-3001' },
            { type: 'PO', id: 'PO-3002' },
          ],
          evidence: [ev('EVENT', eventId, 'expected_duration_hours', 48), ev('ERP', 'PO-3001', 'due_date', '2026-12-10', { item_id: 'ITM-501' })],
          facts: [
            `Supplier ${sup} reported a Line 2 fire.`,
            'PO-3001 (300 units BLDC Motor 24V) is due 2026-12-10.',
            'On-hand stock of ITM-501 is about 2 days of cover.',
          ],
          estimates: [{ statement: 'PO-3001 will arrive about 4 days late.', basis: '48h outage plus 2 days restart and transit time' }],
          assumptions: ['Outage duration equals the reported 48 hours.', 'Other supplier lines are unaffected.'],
          missing_data: ['Supplier capacity after restart not provided', 'Customer penalty terms for late delivery'],
          confidence: 'MEDIUM',
        },
        recommendations: [
          rec(recId, 1, {
            option_type: 'ALTERNATE_SUPPLIER',
            proposed_action: { po_id: 'PO-3001', change: { supplier_id: 'SUP-1003', qty: 300 } },
            action_steps: ['Raise replacement PO with Rhine Precision GmbH', 'Cancel PO-3001 at the failed supplier', 'Notify production planning'],
            estimated_lead_time_days: 2,
            estimated_cost_delta: inr('25200.00'),
            trade_offs: ['Unit price 6% higher', 'Supplier onboarding checks already complete'],
            evidence: [ev('ERP', 'SUP-1003', 'unit_price', '84.00')],
            assumptions: ['SUP-1003 has capacity for 300 units'],
            data_gaps: [],
          }),
          rec(recId, 2, {
            option_type: 'INVENTORY_TRANSFER',
            proposed_action: {
              po_id: 'PO-3001',
              change: { item_id: 'ITM-501', from_location_id: 'WH-PUNE-2', to_location_id: 'WH-PUNE-1', qty: 90 },
            },
            action_steps: ['Transfer 90 units from WH-PUNE-2', 'Re-plan the remaining 210 units'],
            estimated_lead_time_days: 1,
            estimated_cost_delta: inr('6800.00'),
            trade_offs: ['Covers only 30% of the order'],
            evidence: [ev('ERP', 'ITM-501', 'on_hand', 90, { location_id: 'WH-PUNE-2' })],
            assumptions: [],
            data_gaps: ['Safety stock policy for WH-PUNE-2 unknown'],
          }),
          rec(recId, 3, {
            option_type: 'REVISED_SCHEDULE',
            proposed_action: { po_id: 'PO-3001', change: { expected_date: '2026-12-14' } },
            action_steps: ['Agree revised delivery date with the supplier'],
            estimated_lead_time_days: 4,
            estimated_cost_delta: inr('0.00'),
            trade_offs: ['Production line idle for roughly 2 days'],
            evidence: [ev('ERP', 'PO-3001', 'due_date', '2026-12-10', { item_id: 'ITM-501' })],
            assumptions: ['Supplier honours the revised date'],
            data_gaps: [],
          }),
        ],
        no_viable_option_reason: null,
      };
  }
}
