import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BellRing, LoaderCircle, ShieldCheck } from 'lucide-react';
import { ApiError } from '@/api/client';
import { listRiskCases } from '@/api/endpoints';
import { useRiskCases } from '@/api/queries';
import { useClampPage } from '@/api/useClampPage';
import type { RiskCaseState, Severity } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { Card, EmptyState, ErrorState, PageHeader, Skeleton, toast } from '@/components/ui';
import { CaseFilters } from './CaseFilters';
import { SEVERITIES, STATES } from './filterOptions';
import { CaseCardList } from './CaseCardList';
import { CaseTable } from './CaseTable';
import { clockTime } from './format';
import { Pagination } from '@/components/ui/Pagination';
import { SeveritySummary } from './SeveritySummary';
import { SimulateDisruption } from './SimulateDisruption';
import { useIsNarrow } from './useMediaQuery';
import { cn } from '@/lib/utils';
import { useNewCases } from './useNewCases';

export const POLL_MS = 3000;
const PAGE_SIZE = 10;
/** The "waiting" spinner stops here even if the new case is not in the current view. */
const ARRIVAL_WAIT_MS = 15000;

export function RiskInbox() {
  const narrow = useIsNarrow();
  const [params, setParams] = useSearchParams();
  const { hasRole } = useAuth();

  const severity = SEVERITIES.find((s) => s === params.get('severity'));
  const status = STATES.find((s) => s === params.get('status'));
  const page = Math.max(1, Number(params.get('page')) || 1);

  // Success message of a simulation. Another view resets the announcement, so the note goes with it.
  const [note, setNote] = useState<{ message: string; seen: string; gaveUp: boolean } | null>(null);

  const setFilter = (key: 'severity' | 'status', value: Severity | RiskCaseState | undefined) => {
    setNote(null);
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete('page'); // filter change resets paging
    setParams(next);
  };
  const setPage = (p: number) => {
    setNote(null);
    const next = new URLSearchParams(params);
    if (p > 1) next.set('page', String(p));
    else next.delete('page');
    setParams(next);
  };

  const { data, isPending, isError, error, refetch, isPlaceholderData, dataUpdatedAt } = useRiskCases(
    { severity, status, page, page_size: PAGE_SIZE },
    { refetchInterval: POLL_MS, keepPrevious: true },
  );

  const clamping = useClampPage({
    error,
    page,
    pageSize: PAGE_SIZE,
    fetchCount: async () => (await listRiskCases({ severity, status, page: 1, page_size: PAGE_SIZE })).count,
    onClamp: setPage,
  });

  const viewKey = `${severity ?? ''}|${status ?? ''}|${page}`;
  const { fresh, announcement } = useNewCases(
    data && !isPlaceholderData ? data.results.map((c) => c.id) : undefined,
    viewKey,
  );

  // Toast on arrival of a new case.
  useEffect(() => {
    if (announcement) toast.info(announcement, { icon: <BellRing className="h-4 w-4" aria-hidden="true" /> });
  }, [announcement]);

  // A spinner and "in a moment" until the new case shows up.
  const waiting = !!note && !note.gaveUp && note.seen === announcement;
  const message = note?.message;
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setNote((n) => n && { ...n, gaveUp: true }), ARRIVAL_WAIT_MS);
    return () => clearTimeout(timer);
  }, [message]);

  const filtered = !!(severity || status);
  const clearFilters = () => {
    setNote(null);
    const next = new URLSearchParams(params);
    ['severity', 'status', 'page'].forEach((k) => next.delete(k));
    setParams(next);
  };
  const now = dataUpdatedAt; // relative times refresh with every poll

  // Old rows of an empty result would read "No risk cases yet" while the next view loads.
  const loading = isPending || clamping || (isPlaceholderData && data?.count === 0);

  let body;
  if (loading) {
    // Rows as high as the real ones: two lines in the table, three on phones.
    body = narrow ? (
      <div aria-busy="true" aria-label="Loading risk cases" className="divide-y divide-border">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex h-[8.5rem] flex-col justify-center gap-3 px-5">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    ) : (
      <div aria-busy="true" aria-label="Loading risk cases" className="divide-y divide-border">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex h-14 items-center gap-6 px-5">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="hidden h-6 w-28 md:block" />
            <Skeleton className="hidden h-4 w-20 md:block" />
          </div>
        ))}
      </div>
    );
  } else if (!data) {
    body = (
      <ErrorState
        title="Could not load risk cases"
        message={error instanceof Error ? error.message : 'Unknown error'}
        correlationId={error instanceof ApiError ? (error.correlationId ?? undefined) : undefined}
        onRetry={() => void refetch()}
      />
    );
  } else if (data.count === 0) {
    body = filtered ? (
      <EmptyState title="No cases match these filters" description="Try a different severity or status, or clear the filters." />
    ) : (
      <EmptyState
        icon={<ShieldCheck />}
        title="No risk cases yet"
        description="Cases appear here when a supplier disruption is detected."
      />
    );
  } else {
    body = (
      <>
        <div aria-busy={isPlaceholderData || undefined} className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
          {narrow ? (
            <CaseCardList items={data.results} fresh={fresh} now={now} />
          ) : (
            <CaseTable items={data.results} fresh={fresh} now={now} />
          )}
        </div>
        {!filtered && data.count <= 3 && (
          <p className="border-t border-border px-5 py-4 text-center text-13 text-muted">
            New disruptions appear here as soon as they are detected.
          </p>
        )}
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={data.count}
          onPageChange={setPage}
          className="border-t border-border px-5 py-3"
        />
      </>
    );
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="Risk Command Center"
        description="Every disruption across your suppliers, newest first."
        meta={
          <span data-testid="live-indicator" className="inline-flex items-center gap-2">
            {isError && data ? (
              'Update failed, retrying'
            ) : (
              <>
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success-fill ring-4 ring-success-fill/15" />
                <span className="tabular-nums">
                  Live<span className={dataUpdatedAt ? undefined : 'invisible'}>, updated {dataUpdatedAt ? clockTime(dataUpdatedAt) : '00:00'}</span>
                </span>
              </>
            )}
          </span>
        }
        actions={
          hasRole('ADMIN') ? (
            <SimulateDisruption onStart={() => setNote(null)} onAccepted={(message) => setNote({ message, seen: announcement, gaveUp: false })} />
          ) : undefined
        }
      />

      <SeveritySummary severity={severity} onSeverity={(s) => setFilter('severity', s)} pollMs={POLL_MS} />

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3">
          <CaseFilters status={status} onStatus={(s) => setFilter('status', s)} onClear={filtered ? clearFilters : undefined} />
          {note && (
            <p role="status" className="ml-auto flex items-center gap-2 text-13 text-muted">
              {waiting && <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none" />}
              {note.message}
              {waiting && ' The new case appears below in a moment.'}
            </p>
          )}
        </div>
        {body}
      </Card>
    </section>
  );
}
