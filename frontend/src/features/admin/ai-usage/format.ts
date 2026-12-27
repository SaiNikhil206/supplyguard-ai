const IN = 'en-IN';

/** 1234567 -> "12,34,567" */
export const fmtInt = (n: number) => new Intl.NumberFormat(IN, { maximumFractionDigits: 0 }).format(n);

/** 1_250_000 -> "1.25M", 48_200 -> "48.2K" (international units, easier to scan in charts). */
export function fmtCompact(n: number): string {
  const abs = Math.abs(n);
  const trim = (x: number) => String(Number(x.toFixed(2)));
  if (abs >= 1e9) return `${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${trim(n / 1e3)}K`;
  return String(Math.round(n));
}

/** 24999 -> "₹24,999" (whole rupees). */
export const fmtInr = (n: number) =>
  new Intl.NumberFormat(IN, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

/** 2.5 -> "₹2.50" (rates). */
export const fmtInrExact = (n: number) =>
  new Intl.NumberFormat(IN, { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

export const fmtPct = (n: number) => `${Number(n.toFixed(1))}%`;

export const fmtLatency = (ms: number) => (ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`);

/** "2026-11-01" -> "1 Nov 2026" */
export function fmtDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export type RangePreset = '7d' | '30d' | '90d' | 'custom';

export const PRESETS: { id: RangePreset; label: string }[] = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'custom', label: 'Custom' },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Inclusive range ending today (UTC): 7d = today and the 6 days before. */
export function presetRange(preset: Exclude<RangePreset, 'custom'>, now = new Date()): { from: string; to: string } {
  const n = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
  const to = iso(now);
  const from = iso(new Date(now.getTime() - (n - 1) * 86_400_000));
  return { from, to };
}

/** null when the range is usable, else a message. */
export function rangeError(r: { from: string; to: string }): string | null {
  if (!r.from || !r.to) return 'Pick both dates.';
  if (r.from > r.to) return 'The start date must not be after the end date.';
  if ((new Date(r.to).getTime() - new Date(r.from).getTime()) / 86_400_000 + 1 > 366) return 'Range is limited to 366 days.';
  return null;
}

