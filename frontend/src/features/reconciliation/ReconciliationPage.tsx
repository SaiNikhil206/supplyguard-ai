import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleDashed, FileCheck2, FileQuestion, History, Info, PencilLine, Play, SearchX, ShieldAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { ListCard } from '@/components/patterns/ListCard';
import { StatStrip } from '@/components/patterns/StatStrip';
import { Alert, AlertDescription, AlertTitle, Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { toast } from '@/components/ui/Toaster';
import { formatDate, formatDateTime } from '@/features/risk/detail/format';
import { humanize } from '@/lib/overviewStats';
import { useIsNarrow } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import {
  DRIFT_KINDS,
  DRIFT_LABEL,
  RECONCILIATION_PAGE_SIZE,
  useReconciliation,
  useRunReconciliation,
  type DriftItem,
  type DriftKind,
  type DriftStatus,
} from './api';

const KIND_ICON = { MISSING: FileQuestion, PARTIAL: CircleDashed, CHANGED_AFTER_WRITE: PencilLine } as const;

const FIELD_LABEL: Record<string, string> = {
  po_id: 'Purchase order',
  supplier_id: 'Supplier',
  item_id: 'Item',
  qty: 'Quantity',
  expected_date: 'Delivery date',
  from_location_id: 'From location',
  to_location_id: 'To location',
};
const fieldLabel = (key: string) => FIELD_LABEL[key] ?? humanize(key);
const fieldValue = (v: string | number | undefined) => {
  if (v === undefined) return 'nothing';
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? formatDate(v) : String(v);
};

/** Expected above actual, field by field; a value that differs is bold. */
function Difference({ item }: { item: DriftItem }) {
  const { expected, actual } = item;
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual ?? {})])];
  if (!actual)
    return (
      <>
        <ul className="space-y-1">
          {keys.map((k) => (
            <li key={k} className="text-13 text-muted">
              {fieldLabel(k)}: expected <span className="whitespace-nowrap">{fieldValue(expected[k])}</span>
            </li>
          ))}
        </ul>
        <p className="mt-1 font-semibold">Not found in ERP</p>
      </>
    );
  return (
    <ul className="space-y-1">
      {keys.map((k) => {
        const differs = String(expected[k]) !== String(actual[k]);
        return (
          <li key={k}>
            <span className="block text-13 text-muted">
              {fieldLabel(k)}: expected <span className="whitespace-nowrap">{fieldValue(expected[k])}</span>
            </span>
            <span className={cn('block', differs && 'font-semibold')}>
              ERP has <span className="whitespace-nowrap">{fieldValue(actual[k])}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function CaseLink({ id }: { id: string }) {
  return (
    <Link
      to={`/risk/${id}`}
      className="inline-flex min-h-6 items-center whitespace-nowrap rounded-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11"
    >
      {id}
    </Link>
  );
}

/** Reconciliation report (FR-21, R-28). ADMIN / PROCUREMENT_MANAGER only. Read-only: a fix needs a new approved change on the case. */
export function ReconciliationPage() {
  const narrow = useIsNarrow();
  const [kind, setKind] = useState<DriftKind | ''>('');
  const [status, setStatus] = useState<DriftStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useReconciliation({ kind, status, from, to, page });
  const run = useRunReconciliation();
  const rows = q.data?.results ?? [];
  const last = q.data?.run;
  const running = last?.status === 'RUNNING';
  const filtered = Boolean(kind || status || from || to);
  const onFilter = (fn: () => void) => {
    fn();
    setPage(1);
  };
  const clear = () =>
    onFilter(() => {
      setKind('');
      setStatus('');
      setFrom('');
      setTo('');
    });

  const forbidden = q.error instanceof ApiError && q.error.status === 403;
  const lastRun = last ? (last.finished_at ? formatDateTime(last.finished_at) : 'Running now') : '';

  return (
    <section className="space-y-5">
      <PageHeader
        title="Reconciliation"
        description="ERP write-backs compared with the approved changes, to catch drift."
        actions={
          !forbidden && (
            <Button
              size="sm"
              variant="secondary"
              loading={run.isPending || running}
              disabled={running}
              onClick={() => run.mutate(undefined, { onSuccess: () => toast.success('Reconciliation started') })}
            >
              <Play aria-hidden="true" className="h-4 w-4" />
              Run reconciliation now
            </Button>
          )
        }
      />
      {forbidden ? (
        <Card role="alert">
          <EmptyState icon={<ShieldAlert />} title="You do not have access" description="Only admins and procurement managers can view reconciliation." action={<Button asChild variant="secondary" size="sm"><Link to="/">Go to Overview</Link></Button>} />
        </Card>
      ) : (
        <>
          {run.isError && (
            <Alert variant="destructive">
              <AlertTitle>Run not started</AlertTitle>
              <AlertDescription>{run.error instanceof ApiError ? run.error.message : 'Could not start a run.'}</AlertDescription>
            </Alert>
          )}
          {(last || q.isPending) && (
            <div role="group" aria-label="Last run summary" data-testid="recon-summary">
              <StatStrip
                loading={last ? undefined : 4}
                items={
                  last
                    ? [
                        {
                          label: 'Last run',
                          value: (
                            <span data-testid="last-run" className="block text-base leading-snug sm:text-lg">
                              {lastRun}
                            </span>
                          ),
                          hint: `${last.trigger === 'ON_DEMAND' ? 'On demand' : 'Scheduled'}, ${last.checked_count} executions checked`,
                          icon: <History />,
                        },
                        ...DRIFT_KINDS.map((k) => {
                          const Icon = KIND_ICON[k];
                          const n = last.drift_by_kind[k] ?? 0;
                          return {
                            id: k,
                            label: DRIFT_LABEL[k],
                            value: <span data-testid={`count-${k}`}>{n}</span>,
                            hint: n === 1 ? 'open drift item' : 'open drift items',
                            icon: <Icon />,
                            tone: n > 0 ? ('warning' as const) : ('neutral' as const),
                          };
                        }),
                      ]
                    : []
                }
              />
            </div>
          )}
          <p className="flex items-start gap-2 text-13 text-muted">
            <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            No automatic correction - open the case to request a new approved change.
          </p>
          <ListCard
            stale={q.isPlaceholderData}
            hint={rows.length > 0 && (q.data?.count ?? 0) <= 3 ? 'New drift shows up here after the next run.' : undefined}
            onClearFilters={filtered ? clear : undefined}
            pagination={
              q.data && q.data.count > RECONCILIATION_PAGE_SIZE
                ? { page, pageSize: RECONCILIATION_PAGE_SIZE, total: q.data.count, onPageChange: setPage }
                : undefined
            }
            filters={
              <>
                <Select aria-label="Drift type" className="w-full sm:w-52" value={kind} onChange={(e) => onFilter(() => setKind(e.target.value as DriftKind | ''))}>
                  <option value="">All types</option>
                  {DRIFT_KINDS.map((k) => (
                    <option key={k} value={k}>{DRIFT_LABEL[k]}</option>
                  ))}
                </Select>
                <Select aria-label="Status" className="w-full sm:w-40" value={status} onChange={(e) => onFilter(() => setStatus(e.target.value as DriftStatus | ''))}>
                  <option value="">All statuses</option>
                  <option value="OPEN">Open</option>
                  <option value="RESOLVED">Resolved</option>
                </Select>
                <label className="flex items-center gap-2 text-13 text-muted">
                  From
                  <Input type="date" className="w-40" value={from} max={to || undefined} onChange={(e) => onFilter(() => setFrom(e.target.value))} />
                </label>
                <label className="flex items-center gap-2 text-13 text-muted">
                  To
                  <Input type="date" className="w-40" value={to} min={from || undefined} onChange={(e) => onFilter(() => setTo(e.target.value))} />
                </label>
              </>
            }
          >
            {q.isPending ? (
              <div aria-busy="true" className="divide-y divide-border">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="px-5 py-4">
                    <Skeleton className="h-10 w-full" />
                  </div>
                ))}
              </div>
            ) : q.isError ? (
              <ErrorState message="Could not load the reconciliation report." onRetry={() => void q.refetch()} />
            ) : rows.length === 0 ? (
              filtered ? (
                <EmptyState icon={<SearchX />} title="No drift items match" description="Change or clear the filters." action={<Button variant="secondary" size="sm" onClick={clear}>Show all drift items</Button>} />
              ) : (
                <EmptyState icon={<FileCheck2 />} title="No drift found" description="Run a reconciliation to compare the ERP with the approved changes." action={<Button variant="secondary" size="sm" disabled={running || run.isPending} onClick={() => run.mutate(undefined, { onSuccess: () => toast.success('Reconciliation started') })}>Run the first check</Button>} />
              )
            ) : (
              <Table aria-label="Drift items">
                <THead>
                  <TR>
                    <TH>PO</TH>
                    {!narrow && <TH>Case</TH>}
                    {!narrow && <TH>Drift type</TH>}
                    {!narrow && <TH>Expected and actual</TH>}
                    <TH>Status</TH>
                    {!narrow && <TH>Detected</TH>}
                  </TR>
                </THead>
                <TBody>
                  {rows.map((i) => {
                    const detected = <time dateTime={i.detected_at}>{formatDateTime(i.detected_at)}</time>;
                    return (
                      <TR key={`${i.execution_id}-${i.po_id}`}>
                        <TD className="align-top">
                          <span className="whitespace-nowrap font-medium">{i.po_id}</span>
                          {narrow && (
                            <span className="block space-y-1">
                              <CaseLink id={i.case_id} />
                              <span className="block font-medium">{DRIFT_LABEL[i.kind]}</span>
                              <Difference item={i} />
                              <span className="block text-13 text-muted">{detected}</span>
                            </span>
                          )}
                        </TD>
                        {!narrow && <TD className="align-top"><CaseLink id={i.case_id} /></TD>}
                        {!narrow && <TD className="align-top">{DRIFT_LABEL[i.kind]}</TD>}
                        {!narrow && <TD className="align-top"><Difference item={i} /></TD>}
                        <TD className="align-top">
                          <Badge tone={i.status === 'OPEN' ? 'warning' : 'success'}>{i.status === 'OPEN' ? 'Open' : 'Resolved'}</Badge>
                        </TD>
                        {!narrow && <TD className="whitespace-nowrap align-top text-13 text-muted">{detected}</TD>}
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </ListCard>
        </>
      )}
    </section>
  );
}
