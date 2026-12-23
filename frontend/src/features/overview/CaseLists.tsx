import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Inbox } from 'lucide-react';
import type { RiskCaseListItem } from '@/api/types';
import { Money, SeverityBadge, StatusBadge } from '@/components/ui';
import { shortDate } from '@/lib/format';

const rowClass =
  'group flex items-center gap-3 rounded-xl border border-border/60 p-3 transition hover:bg-foreground/5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

const caseHref = (id: string) => `/risk?case=${encodeURIComponent(id)}`;

/** Cases awaiting a human decision; the card links to the Approval Center. */
export function PendingApprovalList({ cases }: { cases: RiskCaseListItem[] }) {
  if (cases.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="text-sm font-medium">Nothing waiting on you</p>
        <p className="text-xs text-muted">No recommendations are awaiting approval.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {cases.slice(0, 5).map((c) => (
        <li key={c.id}>
          <Link to="/approvals" className={rowClass}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <SeverityBadge severity={c.severity} />
                <span className="truncate text-sm font-medium">{c.title}</span>
              </div>
              <div className="mt-1 text-xs text-muted">
                {c.supplier_name ?? c.supplier_id} · <Money value={c.exposure} />
              </div>
            </div>
            <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Latest disruptions as a feed of cases, newest first. */
export function LatestCasesFeed({ cases }: { cases: RiskCaseListItem[] }) {
  if (cases.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-6 text-center text-muted">
        <Inbox aria-hidden="true" className="h-6 w-6" />
        <p className="text-sm">No disruptions recorded yet.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {cases.map((c) => (
        <li key={c.id}>
          <Link to={caseHref(c.id)} className={rowClass}>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <SeverityBadge severity={c.severity} />
                <span className="truncate text-sm font-medium">{c.title}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span>{c.supplier_name ?? c.supplier_id}</span>
                <span aria-hidden="true">·</span>
                <span>{shortDate(c.created_at.slice(0, 10))}</span>
                <StatusBadge status={c.status} />
              </div>
            </div>
            <ArrowRight aria-hidden="true" className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
