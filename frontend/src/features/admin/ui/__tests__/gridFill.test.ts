import { describe, expect, it } from 'vitest';
import { fillSpan, spanFor } from '../gridFill';

/** Lay items out row by row in a 60-column grid and return the filled width of each row. */
function rowWidths(count: number, cols: number): number[] {
  const rows: number[] = [];
  let used = 0;
  for (let i = 0; i < count; i++) {
    const s = spanFor(i, count, cols);
    if (used + s > 60) {
      rows.push(used);
      used = 0;
    }
    used += s;
  }
  rows.push(used);
  return rows;
}

describe('gridFill', () => {
  it('fills every row completely for 1-13 cards at 1-6 columns (no orphan, no gap)', () => {
    for (let cols = 1; cols <= 6; cols++) {
      for (let count = 1; count <= 13; count++) {
        for (const w of rowWidths(count, cols)) expect(w, `${count} cards @ ${cols} cols`).toBe(60);
      }
    }
  });

  it('spreads 5 KPI tiles: 2 cols -> last tile full width, 3 cols -> last two halves, 5 cols -> one row', () => {
    const cols = { base: 1, sm: 2, lg: 3, '2xl': 5 } as const;
    expect(fillSpan(4, 5, cols)).toBe('col-[span_60] lg:col-[span_30] 2xl:col-[span_12]');
    expect(fillSpan(0, 5, cols)).toBe('col-[span_60] sm:col-[span_30] lg:col-[span_20] 2xl:col-[span_12]');
  });

  it('gives a single card the full row at every breakpoint', () => {
    expect(fillSpan(0, 1, { base: 1, md: 2, xl: 3, '2xl': 4 })).toBe('col-[span_60]');
  });
});
