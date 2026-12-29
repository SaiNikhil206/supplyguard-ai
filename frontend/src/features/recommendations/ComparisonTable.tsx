import { CircleCheck, TriangleAlert } from 'lucide-react';
import type { Recommendation } from '@/api/types';
import { Money, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { unsupportedReason } from '@/features/approvals/format';
import { useIsNarrow } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import { OPTION_TYPE_LABEL, bestIds, daysLabel, describeAction, isRecommended, moneyNumber } from './format';

/** A value, "Best" when it is the lowest, and a bar against the highest of the row. */
function Cell({ children, share, best }: { children: React.ReactNode; share: number | null; best: boolean }) {
  return (
    <>
      <span className="flex flex-row-reverse items-baseline justify-between gap-2">
        <span className={cn('whitespace-nowrap tabular-nums', best ? 'font-bold' : 'font-medium')}>{children}</span>
        {best && <span className="text-xs font-semibold text-success">Best</span>}
      </span>
      {share !== null && (
        <span aria-hidden="true" className="mt-1.5 block h-1.5 rounded-full bg-surface-3">
          <span className="ml-auto block h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
        </span>
      )}
    </>
  );
}

const Missing = () => <span className="text-13 text-muted">Not available</span>;

const shareOf = (v: number, all: (number | null)[]) => {
  const max = Math.max(0, ...all.map((n) => n ?? 0));
  return max > 0 ? (Math.max(v, 0) / max) * 100 : 0;
};

function Data({ rec }: { rec: Recommendation }) {
  const blocked = unsupportedReason(rec) !== null;
  const gaps = rec.data_gaps.length;
  const Icon = blocked || gaps ? TriangleAlert : CircleCheck;
  return (
    <span className="flex items-center gap-1.5 text-13">
      <Icon aria-hidden="true" className={cn('h-4 w-4 shrink-0', blocked || gaps ? 'text-warning' : 'text-success')} />
      {blocked ? 'Cannot be approved' : gaps ? `${gaps} missing` : 'Complete'}
    </span>
  );
}

export function ComparisonTable({ recs }: { recs: Recommendation[] }) {
  const narrow = useIsNarrow();
  // Costs in different currencies cannot be ranked or drawn against each other.
  const sameCurrency = new Set(recs.map((r) => r.estimated_cost_delta?.currency).filter(Boolean)).size <= 1;
  const leads = recs.map((r) => r.estimated_lead_time_days);
  const costs = recs.map((r) => moneyNumber(r.estimated_cost_delta));
  const bestLead = bestIds(recs, (r) => r.estimated_lead_time_days);
  const bestCost = sameCurrency ? bestIds(recs, (r) => moneyNumber(r.estimated_cost_delta)) : new Set<string>();

  const lead = (r: Recommendation) =>
    r.estimated_lead_time_days === null ? (
      <Missing />
    ) : (
      <Cell best={bestLead.has(r.id)} share={shareOf(r.estimated_lead_time_days, leads)}>
        {daysLabel(r.estimated_lead_time_days)}
      </Cell>
    );
  const cost = (r: Recommendation) =>
    r.estimated_cost_delta === null ? (
      <Missing />
    ) : (
      <Cell best={bestCost.has(r.id)} share={sameCurrency ? shareOf(moneyNumber(r.estimated_cost_delta) ?? 0, costs) : null}>
        <Money value={r.estimated_cost_delta} />
      </Cell>
    );

  return (
    <Table aria-label="Comparison of recovery options">
      <THead>
        <TR>
          <TH>Option</TH>
          <TH numeric className={narrow ? '' : 'w-32 xl:w-48'}>Lead time</TH>
          <TH numeric className={narrow ? '' : 'w-32 xl:w-48'}>Extra cost</TH>
          {!narrow && <TH className="w-36">Data</TH>}
        </TR>
      </THead>
      <TBody>
        {recs.map((r) => {
          const top = isRecommended(r);
          return (
            <TR key={r.id} className={cn(top && 'bg-accent/50')}>
              <th scope="row" className="py-2.5 pl-5 pr-3 text-left font-normal">
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-13 font-semibold',
                      top ? 'bg-primary text-primary-foreground' : 'bg-surface-3 text-muted',
                    )}
                  >
                    <span className="sr-only">Rank </span>
                    {r.rank}
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2 font-medium">
                      {OPTION_TYPE_LABEL[r.option_type]}
                      {top && <span className="text-xs font-semibold text-primary">Recommended</span>}
                    </span>
                    {!narrow && <span className="line-clamp-2 text-13 text-muted">{describeAction(r)}</span>}
                    {narrow && <Data rec={r} />}
                  </span>
                </span>
              </th>
              <TD numeric>{lead(r)}</TD>
              <TD numeric>{cost(r)}</TD>
              {!narrow && (
                <TD>
                  <Data rec={r} />
                </TD>
              )}
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
