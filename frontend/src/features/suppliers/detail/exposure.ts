import type { Money as MoneyValue, RiskCaseListItem } from '@/api/types';

/** One total per currency. Amounts in different currencies are never added together. */
export function sumByCurrency(cases: RiskCaseListItem[]): MoneyValue[] {
  const totals = new Map<string, number>();
  for (const c of cases) totals.set(c.exposure.currency, (totals.get(c.exposure.currency) ?? 0) + Number(c.exposure.amount));
  return [...totals].map(([currency, n]) => ({ currency, amount: n.toFixed(2) }));
}
