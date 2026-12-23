import type { EventType, RiskCaseListItem } from '@/api/types';

const EVENT_LABELS: Record<EventType, string> = {
  FACTORY_OUTAGE: 'Factory outage',
  SHIPMENT_DELAY: 'Shipment delay',
  QUALITY_HOLD: 'Quality hold',
  CAPACITY_REDUCTION: 'Capacity reduction',
  LOGISTICS_DISRUPTION: 'Logistics disruption',
};

export const eventTypeLabel = (t: EventType): string => EVENT_LABELS[t] ?? t;

/** "just now", "5 min ago", "3 h ago", "2 d ago". Future/invalid timestamps read "just now". */
export function relativeTime(iso: string, now: number = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '-';
  const s = Math.floor(((now || t) - t) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  return `${Math.floor(h / 24)} d ago`;
}

/** hh:mm in 24h local time, as the Overview shows it. */
export function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** What a case is about: its title, or event type and supplier when the title is empty. */
export function caseName(c: Pick<RiskCaseListItem, 'title' | 'event_type' | 'supplier_id' | 'supplier_name'>): string {
  return c.title?.trim() || `${eventTypeLabel(c.event_type)} at ${c.supplier_name ?? c.supplier_id}`;
}
