import clsx from 'clsx';
import { Link } from 'react-router-dom';
import { CircleCheck, Clock } from 'lucide-react';
import { Monogram } from '@/features/risk/ui';
import { latestExecution, type DecidedRow } from '@/api/approvals';
import type { RiskCaseDetail } from '@/api/types';
import { Badge, Button, Money, Table, TableEmptyRow, TBody, TD, TH, THead, TR } from '@/components/ui';
import { DECISION_LABEL, EXECUTION_LABEL, OPTION_LABEL, formatTime, sortedRecommendations, waitingTime } from './format';

const selectedRow = 'bg-primary/10';

export function QueueTable({
  items,
  selectedId,
  onSelect,
  noMatch,
  onClearSearch,
}: {
  onClearSearch?: () => void;
  /** A search hides every waiting case. */
  noMatch?: boolean;
  items: RiskCaseDetail[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (noMatch) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
        <p className="text-sm text-muted">No cases match your search</p>
        {onClearSearch && <Button variant="secondary" size="sm" onClick={onClearSearch}>Clear search</Button>}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success">
          <CircleCheck aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="font-semibold">No approvals waiting</p>
        <p className="text-sm text-muted">You are all caught up. New recommendations appear here.</p>
        <Button asChild variant="secondary" size="sm">
          <Link to="/risk">Open risk cases</Link>
        </Button>
      </div>
    );
  }
  return (
    <ul aria-label="Pending approvals" className="grid gap-3">
      {items.map((c) => {
        const top = sortedRecommendations(c)[0];
        const selected = selectedId === c.id;
        return (
          <li key={c.id}>
            <div
              onClick={() => onSelect(c.id)}
              className={clsx(
                'relative cursor-pointer rounded-md border p-3',
                selected ? 'border-primary bg-accent/50' : 'border-border hover:bg-surface-2/60',
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(c.id);
                  }}
                  className="min-h-6 font-mono text-sm font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {c.id}
                </button>
                <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-medium tabular-nums text-warning ring-1 ring-warning/25">
                  <Clock aria-hidden="true" className="h-3 w-3" />
                  {waitingTime(c.updated_at)}
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <Monogram name={c.supplier_name ?? c.supplier_id} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.supplier_name ?? c.supplier_id}</p>
                  <p className="truncate text-xs text-muted">{top ? OPTION_LABEL[top.option_type] : 'None'}</p>
                </div>
                <p className="num text-base font-semibold">
                  <Money value={c.exposure} />
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function HistoryTable({
  rows,
  selectedId,
  onSelect,
}: {
  rows: DecidedRow[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Table aria-label="Decision history" density="compact">
      <THead>
        <tr>
          <TH>Case</TH>
          <TH>Decision</TH>
        </tr>
      </THead>
      <TBody>
        {rows.length === 0 && <TableEmptyRow colSpan={2}>No decisions yet</TableEmptyRow>}
        {rows.map(({ approval: a, riskCase: c }) => {
          const ex = latestExecution(c);
          return (
            <TR key={a.id} className={clsx('cursor-pointer align-top', selectedId === c.id && selectedRow)} onClick={() => onSelect(c.id)}>
              <TD className="w-px whitespace-nowrap py-2 align-top">
                <button
                  type="button"
                  aria-pressed={selectedId === c.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(c.id);
                  }}
                  className="min-h-6 rounded-sm font-mono text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {c.id}
                </button>
                <span className="block text-xs text-muted">{formatTime(a.decided_at)}</span>
              </TD>
              <TD className="py-2 align-top">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge tone={a.decision === 'APPROVE' ? 'success' : a.decision === 'REJECT' ? 'danger' : 'warning'}>
                    {DECISION_LABEL[a.decision]}
                  </Badge>
                  <span className="text-13">by {a.decided_by}</span>
                </span>
                {a.comments && (
                  <span className="mt-1 line-clamp-2 text-13 text-muted" title={a.comments}>
                    {a.comments}
                  </span>
                )}
                {ex && <span className="block text-13 text-muted">Execution: {EXECUTION_LABEL[ex.status].toLowerCase()}</span>}
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
