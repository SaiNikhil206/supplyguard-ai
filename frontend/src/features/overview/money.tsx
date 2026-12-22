import { formatMoney, type MoneyValue } from '@/components/ui';
import { compactInr } from '@/lib/format';

/** "₹12,50,000.00" -> "₹12,50,000". */
// eslint-disable-next-line react-refresh/only-export-components -- pure formatter next to the component that uses it
export const wholeMoney = (value: MoneyValue) => formatMoney(value).replace(/\.00$/, '');

/** Compact currency (₹44.8L) on screen; the full value is in the tooltip and read by screen readers. */
export function CompactMoney({ value }: { value: MoneyValue }) {
  const full = formatMoney(value);
  const n = Number(value.amount);
  return (
    <span title={full} className="tabular-nums">
      <span aria-hidden="true">{value.currency === 'INR' && Number.isFinite(n) ? compactInr(n) : wholeMoney(value)}</span>
      <span className="sr-only">{full}</span>
    </span>
  );
}
