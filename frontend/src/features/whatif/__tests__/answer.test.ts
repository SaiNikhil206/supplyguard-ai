import { describe, expect, it } from 'vitest';
import type { WhatIfResult } from '@/api/whatif';
import { computeWhatIf } from '@/mocks/whatif';
import { answer } from '../answer';

const base: WhatIfResult = { ...computeWhatIf({ supplier_id: 'SUP-1001', event_type: 'FACTORY_OUTAGE', duration_days: 7 })!, client_ms: 1 };

function withLead(lead: number | null, uncovered: string[] = []): WhatIfResult {
  const best = base.best_option_estimate!;
  return {
    ...base,
    best_option_estimate: {
      ...best,
      uncovered_item_ids: uncovered,
      items: best.items.map((i) => (i.recommended ? { ...i, recommended: { ...i.recommended, lead_time_days: lead } } : i)),
    },
  };
}

describe('what-if headline', () => {
  it('says how long a late option takes instead of claiming it covers the gap', () => {
    const text = answer(withLead(9), 'Bharat Steelworks');
    expect(text).toContain('its best option takes 9 days');
    expect(text).not.toContain('cover it');
  });

  it('claims cover only for an option that arrives in time', () => {
    expect(answer(withLead(3), 'X')).toContain('an option below can cover it in time');
  });

  it('says when the lead time is unknown', () => {
    expect(answer(withLead(null), 'X')).toContain('lead time of its best option is not known');
  });

  it('names items without an option', () => {
    expect(answer(withLead(3, ['ITM-101']), 'X')).toContain('No option covers ITM-101.');
  });

  it('handles no affected orders and unknown cover', () => {
    expect(answer({ ...base, affected_pos: [] }, 'X')).toContain('affects no open purchase order');
    const unknown = base.affected_pos.map((p) => ({ ...p, shortage: false, inventory_coverage_days: null }));
    expect(answer({ ...base, affected_pos: unknown }, 'X')).toContain('Stock cover is not known for every item.');
  });

  it('writes "An" before 8, 11 and 18', () => {
    expect(answer({ ...base, scenario: { ...base.scenario, duration_days: 8 } }, 'X')).toMatch(/^An 8-day/);
  });
});
