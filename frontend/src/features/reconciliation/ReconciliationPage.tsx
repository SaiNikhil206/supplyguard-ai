import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, Play, SearchX, ShieldAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { PageHeader, Alert, AlertDescription, AlertTitle, Badge, Button, EmptyState, ErrorState, Input, Select, Skeleton, Table, TBody, TD, TH, THead, TR, type BadgeTone } from '@/components/ui';
import { formatDateTime } from '@/features/risk/detail/format';
import {
  DRIFT_KINDS,
  DRIFT_LABEL,
  RECONCILIATION_PAGE_SIZE,
  useReconciliation,
  useRunReconciliation,
  type DriftKind,
  type DriftStatus,
} from './api';

const KIND_TONE: Record<DriftKind, BadgeTone> = { MISSING: 'danger', PARTIAL: 'warning', CHANGED_AFTER_WRITE: 'info' };

const fmt = (v: Record<string, string | number> | null) =>
  v ? Object.entries(v).map(([k, val]) => `${k}: ${val}`).join(', ') : 'Not found in ERP';

/** Reconciliation report (FR-21, R-28). ADMIN / PROCUREMENT_MANAGER only. Read-only: a fix needs a new approved change on the case. */
export function ReconciliationPage() {
  const [kind, setKind] = useState<DriftKind | ''>('');
  const [status, setStatus] = useState<DriftStatus | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const q = useReconciliation({ kind, status, from, to, page });
  const run = useRunReconciliation();
  const rows = q.data?.results ?? [];
  const counts = q.data?.run.drift_by_kind;
  const running = q.data?.run.status === 'RUNNING';
  const pages = Math.max(1, Math.ceil((q.data?.count ?? 0) / RECONCILIATION_PAGE_SIZE));
  const onFilter = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const forbidden = q.error instanceof ApiError && q.error.status === 403;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Reconciliation"
        description="ERP write-backs compared with the approved changes, to catch drift."
        meta={q.data ? <span>Last run: <strong>{q.data.run.finished_at ? formatDateTime(q.data.run.finished_at) : 'running now'}</strong></span> : undefined}
        actions={
          !forbidden && (
            <Button size="sm" variant="secondary" loading={run.isPending || running} disabled={running} onClick={() => run.mutate()}>
              <Play aria-hidden="true" className="h-4 w-4" />
              Run reconciliation now
            </Button>
          )
        }
      />
      {forbidden ? (
        <div role="alert" className="rounded-xl border border-border/70 bg-card">
          <EmptyState icon={<ShieldAlert />} title="You do not have access" description="Only admins and procurement managers can view reconciliation." />
        </div>
      ) : q.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : q.isError ? (
        <ErrorState message="Could not load the reconciliation report." onRetry={() => void q.refetch()} />
      ) : (
        <>
          {run.isError && (
            <Alert variant="destructive">
              <AlertTitle>Run not started</AlertTitle>
              <AlertDescription>{run.error instanceof ApiError ? run.error.message : 'Could not start a run.'}</AlertDescription>
            </Alert>
          )}
          <div className="grid grid-cols-3 gap-4 lg:grid-cols-4" data-testid="recon-summary" aria-label="Last run summary" role="group">
            <div className="col-span-3 rounded-xl border border-border/70 bg-card p-4 lg:col-span-1">
              <p className="text-xs text-muted">Last run</p>
              <p className="text-sm font-semibold" data-testid="last-run">
                {q.data.run.finished_at ? formatDateTime(q.data.run.finished_at) : 'Running now'}
              </p>
              <p className="text-xs text-muted">
                {q.data.run.trigger === 'ON_DEMAND' ? 'On demand' : 'Scheduled'} · {q.data.run.checked_count} executions checked
              </p>
            </div>
            {DRIFT_KINDS.map((k) => (
              <div key={k} className="rounded-xl border border-border/70 bg-card p-4">
                <p className="text-xs text-muted">{DRIFT_LABEL[k]}</p>
                <p className="text-2xl font-semibold" data-testid={`count-${k}`}>{counts?.[k] ?? 0}</p>
                <p className="text-xs text-muted">open drift items</p>
              </div>
            ))}
          </div>
          <p className="flex items-start gap-2 text-sm text-muted">
            <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            No automatic correction - open the case to request a new approved change.
          </p>
          <div className="flex flex-wrap gap-3">
            <Select aria-label="Drift type" className="w-52" value={kind} onChange={(e) => onFilter(() => setKind(e.target.value as DriftKind | ''))}>
              <option value="">All types</option>
              {DRIFT_KINDS.map((k) => (
                <option key={k} value={k}>{DRIFT_LABEL[k]}</option>
              ))}
            </Select>
            <Select aria-label="Status" className="w-40" value={status} onChange={(e) => onFilter(() => setStatus(e.target.value as DriftStatus | ''))}>
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="RESOLVED">Resolved</option>
            </Select>
            <label className="flex items-center gap-2 text-sm">
              From
              <Input type="date" className="w-40" value={from} max={to || undefined} onChange={(e) => onFilter(() => setFrom(e.target.value))} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              To
              <Input type="date" className="w-40" value={to} min={from || undefined} onChange={(e) => onFilter(() => setTo(e.target.value))} />
            </label>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={<SearchX />} title="No drift items match" description="Change the filters or run a new reconciliation." />
          ) : (
            <Table density="compact" stickyHeader maxHeight="32rem" aria-label="Drift items">
              <THead>
                <TR>
                  <TH>PO</TH>
                  <TH>Case</TH>
                  <TH>Drift type</TH>
                  <TH>Expected</TH>
                  <TH>Actual</TH>
                  <TH>Status</TH>
                  <TH>Detected</TH>
                </TR>
              </THead>
              <TBody>
                {rows.map((i) => (
                  <TR key={`${i.execution_id}-${i.po_id}`}>
                    <TD className="font-mono text-xs">{i.po_id}</TD>
                    <TD>
                      <Link to={`/risk/${i.case_id}`} className="inline-flex min-h-6 items-center font-mono text-xs text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        {i.case_id}
                      </Link>
                    </TD>
                    <TD><Badge tone={KIND_TONE[i.kind]}>{DRIFT_LABEL[i.kind]}</Badge></TD>
                    <TD className="font-mono text-xs">{fmt(i.expected)}</TD>
                    <TD className="font-mono text-xs">{fmt(i.actual)}</TD>
                    <TD><Badge tone={i.status === 'OPEN' ? 'warning' : 'success'}>{i.status === 'OPEN' ? 'Open' : 'Resolved'}</Badge></TD>
                    <TD><time dateTime={i.detected_at}>{formatDateTime(i.detected_at)}</time></TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
          {pages > 1 && (
            <nav aria-label="Pagination" className="flex items-center gap-3 text-sm">
              <Button size="sm" variant="secondary" disabled={!q.data?.previous} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span aria-live="polite">Page {page} of {pages}</span>
              <Button size="sm" variant="secondary" disabled={!q.data?.next} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
