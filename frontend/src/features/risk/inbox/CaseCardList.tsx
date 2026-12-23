import { Link } from 'react-router-dom';
import type { RiskCaseListItem } from '@/api/types';
import { Money, SeverityBadge, StatusBadge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { relativeTime } from './format';

interface Props {
  items: RiskCaseListItem[];
  fresh: Set<string>;
  now: number;
}

/** Below 640 px: one card (= one link) per case instead of a wide table. */
export function CaseCardList({ items, fresh, now }: Props) {
  return (
    <ul aria-label="Risk cases" className="space-y-3">
      {items.map((c) => (
        <li key={c.id}>
          <Link
            to={`/risk/${c.id}`}
            className={cn(
              'block min-w-0 rounded-2xl border border-border/60 bg-card/80 p-4 shadow-sm backdrop-blur transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              fresh.has(c.id) && 'bg-primary/10 ring-2 ring-primary',
            )}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="font-mono text-sm font-semibold text-primary">{c.id}</span>
              <time dateTime={c.created_at} className="shrink-0 text-xs text-muted">
                {relativeTime(c.created_at, now)}
              </time>
            </span>
            <span className="mt-1 block truncate text-sm font-medium">{c.supplier_name ?? c.supplier_id}</span>
            <span className="mt-2 flex flex-wrap items-center gap-2">
              <SeverityBadge severity={c.severity} />
              <StatusBadge status={c.status} />
            </span>
            <span className="mt-2 block text-base font-semibold tabular-nums">
              <Money value={c.exposure} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
