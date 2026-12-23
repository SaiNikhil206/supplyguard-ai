import type { EventType, RiskCaseListItem } from '@/api/types';
import { formatMoney } from '@/components/ui/Money';

/** Plain words for a case: event types, titles and the sentences the backend writes. */

export const EVENT_LABELS: Record<EventType, string> = {
  FACTORY_OUTAGE: 'Factory outage',
  SHIPMENT_DELAY: 'Shipment delay',
  QUALITY_HOLD: 'Quality hold',
  CAPACITY_REDUCTION: 'Capacity reduction',
  LOGISTICS_DISRUPTION: 'Logistics disruption',
};

export const eventTypeLabel = (t: EventType | string): string => EVENT_LABELS[t as EventType] ?? sentenceCase(t);

function sentenceCase(code: string): string {
  const s = code.toLowerCase().replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The title the backend generates: "<supplier>: <EVENT_TYPE> affects <n> open PO(s)". */
const GENERATED_TITLE = /^.+: [A-Z]+(?:_[A-Z]+)+ affects \d+ open PO\(s\)$/;

/** What a case is about: its title, or event type and supplier when the title says nothing of its own. */
export function caseName(c: Pick<RiskCaseListItem, 'title' | 'event_type' | 'supplier_id' | 'supplier_name'>): string {
  const title = c.title?.trim();
  if (title && !GENERATED_TITLE.test(title)) return title;
  return `${eventTypeLabel(c.event_type)} at ${c.supplier_name ?? c.supplier_id}`;
}

/** All-caps words with an underscore, and the one-word severities and states. Ids like SUP-2001 do not match. */
const CODE_WORD = /\b(?:[A-Z]+(?:_[A-Z]+)+|LOW|MEDIUM|HIGH|CRITICAL|RECEIVED|ANALYZING|APPROVED|REJECTED|EXECUTING|RECOVERED|CLOSED)\b/g;
/** "3 open PO(s)", "2 PO line(s)", "1 day(s)". */
const COUNTED = /\b(\d+)((?: [A-Za-z]+){1,2}?)\(s\)/g;
const AMOUNT = /\b(INR|USD|EUR|GBP|JPY|CNY|SGD|AED) (-?\d+(?:\.\d+)?)/g;

/** A sentence written by the backend, in the words a reader uses. */
export function plainText(text: string): string {
  return text
    .replace(COUNTED, (_, n: string, words: string) => `${n}${words}${n === '1' ? '' : 's'}`)
    .replace(AMOUNT, (_, currency: string, amount: string) => formatMoney({ amount, currency }))
    .replace(CODE_WORD, (code: string, at: number, all: string) => {
      const startsSentence = at === 0 || /[.!?]\s+$/.test(all.slice(0, at));
      const words = sentenceCase(code);
      return startsSentence ? words : words.toLowerCase();
    });
}
