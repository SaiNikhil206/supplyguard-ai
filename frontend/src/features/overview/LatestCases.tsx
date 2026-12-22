import { ChevronRight, Inbox } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { RiskCaseListItem } from '@/api/types';
import { StageRail } from '@/components/patterns';
import { shortDate } from '@/lib/format';
import { humanize } from '@/lib/overviewStats';
import { CompactMoney } from './money';
import { SeverityTile } from './SeverityTile';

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
      {cases.map((c) => (
        <li key={c.id}>
          <Link
            to={`/risk?case=${encodeURIComponent(c.id)}`}
            className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-md px-3 py-2.5 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_7.5rem_4.5rem_auto]"
          >
            <SeverityTile severity={c.severity} />
            <span className="min-w-0">
              <span title={c.title} className="line-clamp-2 font-medium">{c.title}</span>
              <span className="block text-13 text-muted sm:truncate">
                {`${humanize(c.severity)} severity, ${c.supplier_name ?? c.supplier_id}, ${shortDate(c.created_at.slice(0, 10))}`}
              </span>
            </span>
            {/* Phones: one line under the title, status left and amount right. From sm both are grid cells. */}
            <span className="col-span-2 col-start-2 flex items-end justify-between gap-3 sm:contents">
              <span className="w-[7.5rem] sm:w-auto">
                <StageRail status={c.status} className="[&>span:first-child]:whitespace-normal [&>span:first-child]:leading-tight" />
              </span>
              <span className="text-right font-semibold">
                <CompactMoney value={c.exposure} />
              </span>
            </span>
            <ChevronRight
              aria-hidden="true"
              className="col-start-3 row-start-1 h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary sm:col-start-auto sm:row-start-auto"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
