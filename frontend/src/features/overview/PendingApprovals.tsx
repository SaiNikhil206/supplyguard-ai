import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import type { RiskCaseListItem } from '@/api/types';
import { Button, SeverityBadge, formatMoney } from '@/components/ui';
import { caseName } from '@/lib/caseText';
import { humanize } from '@/lib/overviewStats';
import { CompactMoney } from './money';
import { SeverityTile } from './SeverityTile';

const DAY = 86_400_000;

function waiting(since: string): string {
  const days = Math.floor((Date.now() - new Date(since).getTime()) / DAY);
  if (!Number.isFinite(days) || days < 1) return 'Waiting since today';
  return `Waiting ${days} ${days === 1 ? 'day' : 'days'}`;
}

const caseHref = (id: string) => `/risk/${encodeURIComponent(id)}`;
const decideHref = (id: string) => `/approvals?case=${encodeURIComponent(id)}`;

/** Cases awaiting a human decision: the first in full, the next few as compact rows. */
export function PendingApprovals({ cases }: { cases: RiskCaseListItem[] }) {
  const [first, ...rest] = cases;
  const canDecide = useAuth().hasRole('PROCUREMENT_MANAGER');
  if (!first) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-md bg-success-soft text-success">
          <CircleCheck aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="text-sm font-medium">Nothing waiting on you</p>
        <p className="text-13 text-muted">No recommendations are awaiting approval.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 text-13 text-muted">
        <SeverityBadge severity={first.severity} />
        <span>{waiting(first.updated_at)}</span>
      </div>
      <p className="mt-3 text-lg font-semibold leading-snug tracking-[-0.01em]">
        <Link to={caseHref(first.id)} className="inline-block min-h-6 rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {caseName(first)}
        </Link>
      </p>
      <p className="mt-1 text-sm text-muted">{first.supplier_name ?? first.supplier_id}</p>
      <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border">
        <div className="bg-surface-2 px-3 py-2">
          <dt className="text-xs text-muted">Exposure</dt>
          <dd className="font-semibold">{formatMoney(first.exposure)}</dd>
        </div>
        <div className="bg-surface-2 px-3 py-2">
          <dt className="text-xs text-muted">Purchase orders</dt>
          <dd className="font-semibold">{first.affected_po_count}</dd>
        </div>
      </dl>
      {rest.length > 0 && (
        <ul className="mt-3 divide-y divide-border/70 text-sm">
          {rest.slice(0, 3).map((c) => (
            <li key={c.id}>
              <Link
                to={decideHref(c.id)}
                className="flex items-center gap-2 rounded-sm py-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11"
              >
                <SeverityTile severity={c.severity} />
                <span className="sr-only">{`${humanize(c.severity)} severity`}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{caseName(c)}</span>
                  <span className="block truncate text-13 text-muted">{c.supplier_name ?? c.supplier_id}</span>
                </span>
                <span className="shrink-0 font-semibold">
                  <CompactMoney value={c.exposure} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-5">
        <Button asChild className="w-full">
          <Link to={decideHref(first.id)}>
            {canDecide ? 'Review and decide' : 'View approval'}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
