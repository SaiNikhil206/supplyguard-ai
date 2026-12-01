import type { EventType, Severity } from '@/api/types';

export interface SimulateScenarioOption {
  /** Sent as `scenario` to POST /demo/simulate-disruption. */
  name: string;
  label: string;
  description: string;
  /** Used by the MSW mock to build the new case; the real backend decides itself. */
  event_type: EventType;
  severity: Severity;
  supplier_id: string;
  affected_po_count: number;
  exposure: string;
}

/** Names must match backend data/scenarios/<name>.json (SCENARIO_PATTERN ^[a-z0-9_]+$). */
export const SCENARIOS: SimulateScenarioOption[] = [
  {
    name: 'demo',
    label: 'Factory outage at SUP-1008',
    description: 'Line 2 fire halts production for about 48 hours; open POs at risk, alternates available.',
    event_type: 'FACTORY_OUTAGE',
    severity: 'HIGH',
    supplier_id: 'SUP-1008',
    affected_po_count: 2,
    exposure: '491400.00',
  },
  {
    name: 'tc01_valid_event',
    label: 'Quality hold at SUP-1015',
    description: 'Batch failed incoming QC and shipments are on hold.',
    event_type: 'QUALITY_HOLD',
    severity: 'MEDIUM',
    supplier_id: 'SUP-1015',
    affected_po_count: 1,
    exposure: '310312.00',
  },
  {
    name: 'tc03_multiple_open_pos',
    label: 'Furnace failure hitting several open POs',
    description: 'SUP-1020 casting line down for about 72 hours; 5 open purchase orders affected.',
    event_type: 'FACTORY_OUTAGE',
    severity: 'CRITICAL',
    supplier_id: 'SUP-1020',
    affected_po_count: 5,
    exposure: '537649.00',
  },
  {
    name: 'tc05_no_alternates',
    label: 'Factory outage with no alternate supplier',
    description: 'SUP-1040 clean room contaminated for about 96 hours; no validated alternative exists.',
    event_type: 'FACTORY_OUTAGE',
    severity: 'HIGH',
    supplier_id: 'SUP-1040',
    affected_po_count: 1,
    exposure: '474384.00',
  },
];
