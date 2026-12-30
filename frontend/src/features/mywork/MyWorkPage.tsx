import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheckBig, SearchX } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Select, SeverityBadge, Skeleton, type BadgeTone } from '@/components/ui';
import { Pagination } from '@/components/ui/Pagination';
import { formatDate } from '@/features/risk/detail/format';
import { useWorkItems, WORK_KINDS, WORK_PAGE_SIZE, type WorkItem, type WorkKind } from './api';
import { plainText } from '@/lib/caseText';

const KIND: Record<WorkKind, { label: string; tone: BadgeTone; action: string }> = {
  CASE_NEEDS_APPROVAL: { label: 'Approval needed', tone: 'warning', action: 'Open case' },
  EXECUTION_FAILED: { label: 'Execution failed', tone: 'danger', action: 'Open case' },
  STAGE_REQUEST: { label: 'Stage request', tone: 'info', action: 'Open lifecycle' },
  DOCUMENT_EXPIRED: { label: 'Document expired', tone: 'danger', action: 'Open lifecycle' },
  DOCUMENT_EXPIRING: { label: 'Document expiring', tone: 'warning', action: 'Open lifecycle' },
  RISK_ALERT: { label: 'Risk alert', tone: 'warning', action: 'Open' },
};

/** Titles are written by the server, with dates as 2026-10-23. */
const readableDates = (text: string) => text.replace(/\b\d{4}-\d{2}-\d{2}\b/g, formatDate);

function WorkRow({ item }: { item: WorkItem }) {
  const kind = KIND[item.kind];
  const title = readableDates(plainText(item.title));
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3" data-testid={`work-item-${item.id}`}>
      <div className="min-w-0 flex-1 basis-64 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={kind.tone}>{kind.label}</Badge>
          {item.severity && <SeverityBadge severity={item.severity} size="sm" />}
        </div>
        <p className="break-words text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted">
          <span className="font-mono">{item.entity_id}</span>, waiting since{' '}
          <time dateTime={item.waiting_since}>{formatDate(item.waiting_since)}</time>
          {item.due_at && (
            <>
              {', '}expiry date <time dateTime={item.due_at}>{formatDate(item.due_at)}</time>
            </>
          )}
        </p>
      </div>
      <Link
        to={item.route}
        aria-label={`${kind.action}: ${title}`}
        className="inline-flex min-h-6 items-center text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {kind.action}
      </Link>
    </li>
  );
}

/** My work inbox (FR-10, R-24): what is waiting for the signed-in user. */
export function MyWorkPage() {
  const [kind, setKind] = useState<WorkKind | ''>('');
  const [page, setPage] = useState(1);
  const q = useWorkItems(kind, page);
  const { hasRole } = useAuth();
  // Approval and failed-execution items only ever reach these roles.
  const decides = hasRole('ADMIN', 'PROCUREMENT_MANAGER');
  const counts = q.data?.counts_by_kind;
  const total = counts ? WORK_KINDS.reduce((sum, k) => sum + (counts[k] ?? 0), 0) : 0;

  const choose = (next: WorkKind | '') => {
    setKind(next);
    setPage(1);
  };
  // A page can fall off the end when items are resolved elsewhere (the API answers 404).
  const pastEnd = q.isError && q.error instanceof ApiError && q.error.status === 404 && page > 1;
  if (pastEnd) setPage(1);

  return (
    <section className="space-y-6" aria-busy={q.isFetching}>
      <PageHeader
        title="My work"
        description="What is waiting for you, most urgent first."
        meta={counts && <span><strong>{total}</strong> open {total === 1 ? 'item' : 'items'}</span>}
      />

      {q.isPending ? (
        <div role="status" aria-label="Loading your work" className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : q.isError ? (
        <ErrorState
          title="Could not load your work"
          message={q.error instanceof ApiError ? q.error.message : 'Check your connection and try again.'}
          correlationId={q.error instanceof ApiError ? (q.error.correlationId ?? undefined) : undefined}
          onRetry={() => void q.refetch()}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={<CircleCheckBig />}
          title="Nothing is waiting for you"
          description={decides ? 'New approvals, failed executions and expiring documents show up here.' : 'Expired and expiring supplier documents show up here.'}
          action={
            <Button asChild variant="secondary">
              <Link to="/risk">View risk cases</Link>
            </Button>
          }
        />
      ) : (
        <>
          <Select aria-label="Filter by type" className="w-64" value={kind} onChange={(e) => choose(e.target.value as WorkKind | '')}>
            <option value="">All types ({total})</option>
            {WORK_KINDS.filter((k) => (counts?.[k] ?? 0) > 0 || k === kind).map((k) => (
              <option key={k} value={k}>
                {KIND[k].label} ({counts?.[k] ?? 0})
              </option>
            ))}
          </Select>
          {q.data.results.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title="No items of this type"
              description="They have been dealt with. Show everything else that is waiting."
              action={<Button variant="secondary" onClick={() => choose('')}>Show all types</Button>}
            />
          ) : (
            <Card>
              <ul aria-label="Work items" className="divide-y divide-border">
                {q.data.results.map((item) => (
                  <WorkRow key={item.id} item={item} />
                ))}
              </ul>
            </Card>
          )}
          {q.data.count > WORK_PAGE_SIZE && (
            <Pagination page={page} pageSize={WORK_PAGE_SIZE} total={q.data.count} onPageChange={setPage} />
          )}
        </>
      )}
    </section>
  );
}
