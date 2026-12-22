import { ChevronRight, CircleAlert, CircleCheck, Inbox, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RiskCaseListItem, Severity } from '@/api/types';
import { StageRail } from '@/components/patterns';
import { shortDate } from '@/lib/format';
import { humanize } from '@/lib/overviewStats';
import { cn } from '@/lib/utils';
import { CompactMoney } from './money';

const TILE: Record<Severity, { icon: LucideIcon; tone: string }> = {
  CRITICAL: { icon: OctagonAlert, tone: 'bg-danger-soft text-danger' },
  HIGH: { icon: TriangleAlert, tone: 'bg-high-soft text-high' },
  MEDIUM: { icon: CircleAlert, tone: 'bg-warning-soft text-warning' },
  LOW: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
};

/** Latest disruptions, newest first, each with how far its case is from recovery. */
export function LatestCasesFeed({ cases }: { cases: RiskCaseListItem[] }) {
  if (cases.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center text-muted">
        <Inbox aria-hidden="true" className="h-6 w-6" />
        <p className="text-sm">No disruptions recorded yet.</p>
      </div>
    );
  }
  return (
    <ul className="flex flex-1 flex-col justify-around">
      {cases.map((c) => {
        const { icon: Icon, tone } = TILE[c.severity];
        return (
          <li key={c.id}>
            <Link
              to={`/risk?case=${encodeURIComponent(c.id)}`}
              className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_10rem_4.5rem_auto]"
            >
              <span aria-hidden="true" title={`${humanize(c.severity)} severity`} className={cn('flex h-9 w-9 items-center justify-center rounded-md', tone)}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span title={c.title} className="block truncate font-medium">{c.title}</span>
                <span className="block text-13 text-muted sm:truncate">
                  {`${humanize(c.severity)} severity, ${c.supplier_name ?? c.supplier_id}, ${shortDate(c.created_at.slice(0, 10))}`}
                </span>
              </span>
              <span className="col-start-2 sm:col-start-auto">
                <StageRail status={c.status} />
              </span>
              <span className="hidden text-right font-semibold sm:block">
                <CompactMoney value={c.exposure} />
              </span>
              <ChevronRight
                aria-hidden="true"
                className="col-start-3 row-start-1 h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary sm:col-start-auto sm:row-start-auto"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
