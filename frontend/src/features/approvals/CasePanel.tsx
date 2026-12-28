import { isPending, latestExecution, useWatchedCase } from '@/api/approvals';
import { ApiError } from '@/api/client';
import { Badge, ErrorState, Money, Skeleton, StatusBadge } from '@/components/ui';
import { caseName, plainText } from '@/lib/caseText';
import { DecisionForm } from './DecisionForm';
import { ExecutionPanel } from './ExecutionPanel';
import { DECISION_LABEL, formatTime } from './format';

export interface CasePanelProps {
  caseId: string;
  canDecide: boolean;
  actor: string;
  onNotice: (message: string, tone: 'success' | 'error') => void;
}

const shell = 'rounded-lg border border-border bg-card shadow-soft';

export function CasePanel({ caseId, canDecide, actor, onNotice }: CasePanelProps) {
  const q = useWatchedCase(caseId);

  if (q.isLoading) {
    return (
      <div role="status" aria-label="Loading case" className={`${shell} space-y-3 p-5`}>
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-24" />
        <Skeleton className="h-10" />
      </div>
    );
  }
  if (q.error || !q.data) {
    return (
      <div className={shell}>
        <ErrorState
          message={q.error instanceof ApiError ? q.error.message : 'Could not load this case.'}
          correlationId={q.error instanceof ApiError ? (q.error.correlationId ?? undefined) : undefined}
          onRetry={() => void q.refetch()}
        />
      </div>
    );
  }

  const c = q.data;
  const execution = latestExecution(c);
  return (
    <section aria-label={`Case ${c.id}`} className={`${shell} animate-in fade-in-0 slide-in-from-right-2 space-y-5 p-5 duration-300`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64 space-y-1">
          <h2 className="text-lg font-semibold">{caseName(c)}</h2>
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-13 text-muted">
            <span className="num">{c.id}</span>
            <span>{c.supplier_name ?? c.supplier_id}</span>
            <span>
              Exposure <Money value={c.exposure} />
            </span>
            <span>
              {c.affected_po_count} affected PO{c.affected_po_count === 1 ? '' : 's'}
            </span>
          </p>
        </div>
        <StatusBadge status={c.status} />
      </header>
      {c.analysis && <p className="max-w-[80ch] text-sm">{plainText(c.analysis.summary)}</p>}

      {isPending(c) && <DecisionForm key={c.id} riskCase={c} canDecide={canDecide} actor={actor} onNotice={onNotice} />}

      {c.approvals.length > 0 && !isPending(c) && (
        <ul className="space-y-1 text-sm">
          {c.approvals.map((a) => (
            <li key={a.id}>
              <Badge tone={a.decision === 'APPROVE' ? 'success' : a.decision === 'REJECT' ? 'danger' : 'warning'}>
                {DECISION_LABEL[a.decision]}
              </Badge>{' '}
              by {a.decided_by} on {formatTime(a.decided_at)}
              {a.comments && <span className="block text-muted">&ldquo;{a.comments}&rdquo;</span>}
            </li>
          ))}
        </ul>
      )}

      {execution && <ExecutionPanel execution={execution} canRetry={canDecide} onNotice={onNotice} />}
    </section>
  );
}
