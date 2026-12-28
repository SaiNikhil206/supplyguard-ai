import { formatMoney, type MoneyValue } from '@/components/ui';
import { compactInr } from '@/lib/format';

/** Compact currency (₹44.8L) on screen; the full value is in the tooltip and read by screen readers. */
export function CompactMoney({ value }: { value: MoneyValue }) {
  const full = formatMoney(value);
  const n = Number(value.amount);
  return (
    <span title={full} className="tabular-nums">
      <span aria-hidden="true">{value.currency === 'INR' && Number.isFinite(n) ? compactInr(n) : full}</span>
      <span className="sr-only">{full}</span>
    </span>
  );
}
