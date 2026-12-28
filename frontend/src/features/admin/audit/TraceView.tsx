import { AlertTriangle, ArrowLeft, CheckCircle2, Radio, ScanSearch, UserCheck, Zap } from 'lucide-react';
import { AdminError } from '../ui/AdminError';
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui';
import { useAuditTrace, type AuditEvent } from '@/api/admin/audit';
import { cn } from '@/lib/utils';
import { formatGap, groupByStage, type Stage } from './stages';
import { CopyId, EntityLink } from './AuditTable';
import { actionSentence, actorName, detailText, formatAt } from './format';

const STAGE_ICON: Record<Stage, typeof Radio> = {
  Event: Radio,
  Analysis: ScanSearch,
  Approval: UserCheck,
  Execution: Zap,
};

export function TraceView({ correlationId, onBack }: { correlationId: string; onBack: () => void }) {
  const q = useAuditTrace(correlationId);

  return (
    <section aria-label="Correlation trace" className="space-y-4 px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to list
        </Button>
        <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-semibold">
          Trace <CopyId id={correlationId} />
        </h2>
      </div>

      {q.isLoading && (
        <div className="space-y-3" aria-busy="true">
          <span className="sr-only">Loading the trace</span>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-md" />
          ))}
        </div>
      )}
      {q.isError && <AdminError error={q.error} refetch={q.refetch} />}
      {q.data && q.data.length === 0 && (
        <EmptyState icon={<ScanSearch />} title="No audit events match this correlation id." description="Check the id or go back to the list." action={<Button variant="secondary" size="sm" onClick={onBack}>Back to all events</Button>} />
      )}
      {q.data && q.data.length > 0 && <Stages events={q.data} />}
    </section>
  );
}

function Event({ e }: { e: AuditEvent }) {
  const detail = detailText(e);
  const who = actorName(e);
  return (
    <>
      <p className="font-medium">{actionSentence(e)}</p>
      <p className="flex flex-wrap items-center gap-x-3 text-13">
        <EntityLink e={e} />
        <span className="text-muted">
          {who.name}, {formatAt(e.at, true)}
        </span>
      </p>
      {detail && <p className="break-words text-13 text-muted">{detail}</p>}
      <details className="text-13 text-muted">
        <summary className="inline-flex min-h-6 cursor-pointer items-center rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Technical details
        </summary>
        <p className="break-all font-mono text-xs">{e.action}</p>
      </details>
    </>
  );
}

/** A dot on the timeline with the line to the next one. */
function Marker({ icon: Icon, last, warn }: { icon: typeof Radio; last: boolean; warn?: boolean }) {
  return (
    <>
      {!last && <span aria-hidden="true" className="absolute bottom-0 left-4 top-9 w-px bg-border" />}
      <span
        aria-hidden="true"
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
          warn ? 'border-warning-line bg-warning-soft text-warning' : 'border-border bg-surface-2 text-muted',
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
    </>
  );
}

function Stages({ events }: { events: AuditEvent[] }) {
  const { groups, other } = groupByStage(events);
  const missing = groups.filter((g) => g.events.length === 0).length;
  const gaps = groups.map((g, i) => {
    if (!g.events.length) return null;
    const start = new Date(g.events[0].at).getTime();
    for (let k = i - 1; k >= 0; k--) {
      const prev = groups[k].events;
      if (prev.length) return Math.max(0, start - new Date(prev[prev.length - 1].at).getTime());
    }
    return null;
  });

  return (
    <div className="space-y-4">
      <Badge tone={missing === 0 ? 'success' : 'warning'}>
        {missing === 0 ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
        {groups.length - missing} of {groups.length} stages recorded
      </Badge>
      <ol>
        {groups.map((g, i) => {
          const gap = gaps[i];
          const empty = g.events.length === 0;
          return (
            <li key={g.stage} data-testid="trace-stage" aria-label={g.stage} className="relative flex gap-4 pb-6 last:pb-0">
              <Marker icon={empty ? AlertTriangle : STAGE_ICON[g.stage]} warn={empty} last={i === groups.length - 1 && other.length === 0} />
              <div className="min-w-0 flex-1 space-y-2 pt-1.5">
                <h3 className="text-sm font-semibold">
                  {g.stage}
                  {gap !== null && <span className="ml-2 text-13 font-normal text-muted">{formatGap(gap)} after the previous stage</span>}
                </h3>
                {empty ? (
                  <p className="text-sm text-warning">Missing stage: no {g.stage} events recorded for this correlation id.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {g.events.map((e) => (
                      <li key={e.id} data-testid="trace-event" className="space-y-0.5 py-2 text-sm first:pt-0 last:pb-0">
                        <Event e={e} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          );
        })}
        {other.length > 0 && (
          <li data-testid="trace-other" className="space-y-2 pl-12">
            <h3 className="text-sm font-semibold">Other events</h3>
            <ul className="divide-y divide-border">
              {other.map((e) => (
                <li key={e.id} className="space-y-0.5 py-2 text-sm first:pt-0 last:pb-0">
                  <Event e={e} />
                </li>
              ))}
            </ul>
          </li>
        )}
      </ol>
    </div>
  );
}
