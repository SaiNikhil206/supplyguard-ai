import { Archive, Ban, CircleX, type LucideIcon } from 'lucide-react';
import type { RiskCaseListItem, RiskCaseState } from '@/api/types';
import { humanize, pipelineCounts } from '@/lib/overviewStats';
import { cn } from '@/lib/utils';

const STAGES: RiskCaseState[] = ['RECEIVED', 'ANALYZING', 'RECOMMENDATION_READY', 'PENDING_APPROVAL', 'APPROVED', 'EXECUTING', 'RECOVERED'];
const FILL: Partial<Record<RiskCaseState, string>> = { PENDING_APPROVAL: 'bg-warning-fill', RECOVERED: 'bg-success-fill' };
const OFF_PATH: { state: RiskCaseState; icon: LucideIcon; tone: string }[] = [
  { state: 'EXECUTION_FAILED', icon: CircleX, tone: 'text-danger' },
  { state: 'REJECTED', icon: Ban, tone: 'text-muted' },
  { state: 'CLOSED', icon: Archive, tone: 'text-muted' },
];

const countsOf = (cases: RiskCaseListItem[]) => new Map(pipelineCounts(cases).map((d) => [d.key, d.value]));

/** The seven stages from detection to recovery, each with its number of cases. */
export function StatusRail({ cases }: { cases: RiskCaseListItem[] }) {
  const counts = countsOf(cases);
  return (
    <ol aria-label="Risk cases by status" className="grid flex-1 grid-cols-1 content-center gap-x-2.5 sm:grid-cols-[repeat(2,minmax(min-content,1fr))_minmax(min-content,1.45fr)_repeat(4,minmax(min-content,1fr))]">
      {STAGES.map((state) => {
        const n = counts.get(state) ?? 0;
        return (
          <li key={state} className="flex min-w-0 items-center gap-3 py-1.5 sm:flex-col sm:items-stretch sm:gap-0 sm:py-0">
            <span className={cn('order-2 text-13 leading-tight sm:order-3 sm:mt-2.5', n ? 'font-medium text-foreground' : 'text-muted')}>
              {humanize(state)}
            </span>
            <span className={cn('order-3 ml-auto text-2xl leading-none tracking-[-0.02em] sm:order-1 sm:ml-0', n ? 'font-semibold' : 'text-muted')}>
              {n}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'order-1 h-2.5 w-2.5 shrink-0 rounded-[3px] sm:order-2 sm:mt-3 sm:h-2 sm:w-full sm:rounded-full',
                n ? (FILL[state] ?? 'bg-primary') : 'bg-surface-3',
              )}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** Cases that left the normal path. All three always show, zero included. */
export function OffPathCounts({ cases }: { cases: RiskCaseListItem[] }) {
  const counts = countsOf(cases);
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-13">
      {OFF_PATH.map(({ state, icon: Icon, tone }) => (
        <div key={state} className="flex items-center gap-1.5">
          <dt className="flex items-center gap-1.5 text-muted">
            <Icon aria-hidden="true" className={cn('h-3.5 w-3.5', tone)} />
            {humanize(state)}
          </dt>
          <dd className="font-semibold tabular-nums">{counts.get(state) ?? 0}</dd>
        </div>
      ))}
    </dl>
  );
}
