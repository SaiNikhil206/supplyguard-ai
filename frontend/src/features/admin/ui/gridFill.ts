/**
 * Orphan-free card grids (R-30).
 *
 * Use `GRID_FILL` (a 60-column grid) and give each child `fillSpan(index, count, cols)`.
 * Full rows use `60 / cols` columns per item; the last, shorter row is spread so its items share
 * the whole row (7 cards at 3 columns -> 3, 3, then 1 full-width; 5 cards at 3 columns -> 3, then 2 halves).
 * Works for 1-6 columns (60 divides evenly by all of them). Class names are written out in full for Tailwind.
 */
export type Breakpoint = 'base' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type GridCols = Partial<Record<Breakpoint, number>>;

export const GRID_FILL = 'grid grid-cols-[repeat(60,minmax(0,1fr))] gap-4';

const SPAN: Record<Breakpoint, Record<number, string>> = {
  base: { 10: 'col-[span_10]', 12: 'col-[span_12]', 15: 'col-[span_15]', 20: 'col-[span_20]', 30: 'col-[span_30]', 60: 'col-[span_60]' },
  sm: { 10: 'sm:col-[span_10]', 12: 'sm:col-[span_12]', 15: 'sm:col-[span_15]', 20: 'sm:col-[span_20]', 30: 'sm:col-[span_30]', 60: 'sm:col-[span_60]' },
  md: { 10: 'md:col-[span_10]', 12: 'md:col-[span_12]', 15: 'md:col-[span_15]', 20: 'md:col-[span_20]', 30: 'md:col-[span_30]', 60: 'md:col-[span_60]' },
  lg: { 10: 'lg:col-[span_10]', 12: 'lg:col-[span_12]', 15: 'lg:col-[span_15]', 20: 'lg:col-[span_20]', 30: 'lg:col-[span_30]', 60: 'lg:col-[span_60]' },
  xl: { 10: 'xl:col-[span_10]', 12: 'xl:col-[span_12]', 15: 'xl:col-[span_15]', 20: 'xl:col-[span_20]', 30: 'xl:col-[span_30]', 60: 'xl:col-[span_60]' },
  '2xl': { 10: '2xl:col-[span_10]', 12: '2xl:col-[span_12]', 15: '2xl:col-[span_15]', 20: '2xl:col-[span_20]', 30: '2xl:col-[span_30]', 60: '2xl:col-[span_60]' },
};

const ORDER: Breakpoint[] = ['base', 'sm', 'md', 'lg', 'xl', '2xl'];

/** Span (out of 60) of item `index` of `count` when the grid shows `cols` columns. */
export function spanFor(index: number, count: number, cols: number): number {
  if (cols < 1 || cols > 6) return 60;
  const rem = count % cols;
  if (rem > 0 && index >= count - rem) return 60 / rem;
  return 60 / cols;
}

/** Tailwind span classes for one item across breakpoints. `cols` lists the column count per breakpoint. */
export function fillSpan(index: number, count: number, cols: GridCols): string {
  const out: string[] = [];
  let prev = -1;
  for (const bp of ORDER) {
    const c = cols[bp];
    if (c === undefined) continue;
    const span = spanFor(index, count, c);
    if (span === prev) continue; // inherited from the smaller breakpoint
    prev = span;
    out.push(SPAN[bp][span] ?? '');
  }
  return out.join(' ');
}
