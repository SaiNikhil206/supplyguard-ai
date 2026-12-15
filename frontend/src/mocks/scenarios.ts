import type { EventType, Severity } from '@/api/types';
import { SCENARIO_CHOICES } from '@/features/risk/inbox/scenarios';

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

type MockExtras = Pick<SimulateScenarioOption, 'supplier_id' | 'affected_po_count' | 'exposure'>;

const EXTRAS: Record<string, MockExtras> = {
  demo: { supplier_id: 'SUP-1008', affected_po_count: 2, exposure: '491400.00' },
  tc01_valid_event: { supplier_id: 'SUP-1015', affected_po_count: 1, exposure: '310312.00' },
  tc03_multiple_open_pos: { supplier_id: 'SUP-1020', affected_po_count: 5, exposure: '537649.00' },
  tc05_no_alternates: { supplier_id: 'SUP-1040', affected_po_count: 1, exposure: '474384.00' },
};

/** Labels live in features/risk/inbox/scenarios.ts (production code); this adds the data the MSW mock needs. */
export const SCENARIOS: SimulateScenarioOption[] = SCENARIO_CHOICES.map((c) => ({ ...c, ...EXTRAS[c.name] }));
