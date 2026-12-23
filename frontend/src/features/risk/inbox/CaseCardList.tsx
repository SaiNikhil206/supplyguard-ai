import { Link } from 'react-router-dom';
import type { RiskCaseListItem } from '@/api/types';
import { StageRail } from '@/components/patterns/StageRail';
import { Money, SeverityBadge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { caseName, eventTypeLabel, relativeTime } from './format';
import { NewMark } from './NewMark';

interface Props {
  items: RiskCaseListItem[];
  fresh: Set<string>;
  now: number;
}

/** Below 768 px: rows with hairlines inside the same card, each row one link. */
export function CaseCardList({ items, fresh, now }: Props) {
  return (
    <ul aria-label="Risk cases" className="divide-y divide-border">
      {items.map((c) => {
        const isNew = fresh.has(c.id);
        const name = caseName(c);
        const nameId = `case-name-${c.id}`;
        return (
          <li
            key={c.id}
            className={cn('relative px-5 py-3 hover:bg-surface-2/60', isNew && 'bg-accent ring-2 ring-inset ring-primary')}
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 items-start gap-2">
                <span id={nameId} title={name} className="line-clamp-2 min-w-0 font-medium">
                  {name}
                </span>
                {isNew && <NewMark />}
              </span>
              <Money value={c.exposure} className="shrink-0 font-semibold" />
            </div>
            <p className="mt-0.5 text-13 text-muted">
              <Link
                to={`/risk/${c.id}`}
                aria-describedby={nameId}
                className="num font-medium text-primary after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
              >
                {c.id}
              </Link>
              {', '}
              <span>{eventTypeLabel(c.event_type)}</span>
              {', '}
              <span>{c.supplier_name ?? c.supplier_id}</span>
              {', '}
              <time dateTime={c.created_at} className="whitespace-nowrap">{relativeTime(c.created_at, now)}</time>
            </p>
            <div className="mt-2 flex items-end justify-between gap-3">
              <SeverityBadge severity={c.severity} />
              <StageRail status={c.status} className="items-end" />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
