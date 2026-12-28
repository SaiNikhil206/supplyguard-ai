import type { Money, OptionType, Recommendation } from '@/api/types';
import { unsupportedReason } from '@/features/approvals/format';
import { formatDate } from '@/features/risk/detail/format';

export const OPTION_TYPE_LABEL: Record<OptionType, string> = {
  ALTERNATE_SUPPLIER: 'Alternate supplier',
  INVENTORY_TRANSFER: 'Inventory transfer',
  REVISED_SCHEDULE: 'Revised schedule',
  SPLIT_ORDER: 'Split order',
};

/** Proposed action in plain words, e.g. "Move 400 units of PO-1001 to SUP-2001". */
export function describeAction(rec: Pick<Recommendation, 'option_type' | 'proposed_action'>): string {
  const po = rec.proposed_action?.po_id;
  // The backend may send `{}` for an option it could not turn into an action.
  if (!po) return 'No action details';
  const c = rec.proposed_action.change ?? {};
  const qtyOf = c.qty === undefined ? '' : `${c.qty} units of `;
  switch (rec.option_type) {
    case 'ALTERNATE_SUPPLIER':
      return `Move ${qtyOf}${po} to ${c.supplier_id ?? 'an alternate supplier'}`;
    case 'SPLIT_ORDER':
      return `Split ${qtyOf}${po} to ${c.supplier_id ?? 'a second supplier'}`;
    case 'INVENTORY_TRANSFER':
      return `Transfer ${c.qty === undefined ? 'stock' : `${c.qty} units`}${c.item_id ? ` of ${c.item_id}` : ''} from ${c.from_location_id ?? 'another location'} to ${c.to_location_id ?? 'the plant'} (for ${po})`;
    case 'REVISED_SCHEDULE':
      return `Change the delivery date of ${po} to ${c.expected_date ? formatDate(c.expected_date) : 'a new date'}`;
  }
}

export function moneyNumber(m: Money | null): number | null {
  if (!m) return null;
  const n = Number(m.amount);
  return Number.isFinite(n) ? n : null;
}

/** Ids of options holding the lowest value (ties all win). Null values never win. */
export function bestIds(recs: Recommendation[], pick: (r: Recommendation) => number | null): Set<string> {
  const vals = recs.flatMap((r) => {
    const v = pick(r);
    return v === null ? [] : [{ id: r.id, v }];
  });
  if (vals.length === 0) return new Set();
  const min = Math.min(...vals.map((x) => x.v));
  return new Set(vals.filter((x) => x.v === min).map((x) => x.id));
}

export const daysLabel = (n: number): string => `${n} day${n === 1 ? '' : 's'}`;

/** The API returns every round; only the latest one is still on offer. */
export function latestRound(recs: Recommendation[]): Recommendation[] {
  const round = Math.max(1, ...recs.map((r) => r.round ?? 1));
  return recs.filter((r) => (r.round ?? 1) === round).sort((a, b) => a.rank - b.rank);
}

/** What a manager can still decide on: latest round, not yet decided (the backend answers 409 otherwise). */
export function openOptions(recs: Recommendation[]): Recommendation[] {
  return latestRound(recs).filter((r) => (r.status ?? 'PENDING') === 'PENDING');
}

/** The option to call "Recommended": the first one, unless it cannot be approved or was turned down. */
export function isRecommended(r: Recommendation): boolean {
  return r.rank === 1 && !unsupportedReason(r) && r.status !== 'REJECTED' && r.status !== 'CHANGES_REQUESTED';
}
