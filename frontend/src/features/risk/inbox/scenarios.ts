import type { EventType, Severity } from '@/api/types';

/** Scenario choices for POST /demo/simulate-disruption. `name` must match backend data/scenarios/<name>.json (^[a-z0-9_]+$). */
export interface ScenarioChoice {
  name: string;
  label: string;
  description: string;
  /** Display only (icon + badge); the backend decides the real event. */
  event_type: EventType;
  severity: Severity;
}

export const SCENARIO_CHOICES: ScenarioChoice[] = [
  { name: 'demo', label: 'Factory outage at SUP-1008', description: 'Line 2 fire halts production for about 48 hours; open POs at risk, alternates available.', event_type: 'FACTORY_OUTAGE', severity: 'HIGH' },
  { name: 'tc01_valid_event', label: 'Quality hold at SUP-1015', description: 'Batch failed incoming QC and shipments are on hold.', event_type: 'QUALITY_HOLD', severity: 'MEDIUM' },
  { name: 'tc03_multiple_open_pos', label: 'Furnace failure hitting several open POs', description: 'SUP-1020 casting line down for about 72 hours; 5 open purchase orders affected.', event_type: 'FACTORY_OUTAGE', severity: 'CRITICAL' },
  { name: 'tc05_no_alternates', label: 'Factory outage with no alternate supplier', description: 'SUP-1040 clean room contaminated for about 96 hours; no validated alternative exists.', event_type: 'FACTORY_OUTAGE', severity: 'HIGH' },
];
