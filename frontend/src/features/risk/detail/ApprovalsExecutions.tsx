import type { Approval, Execution } from '@/api/types';
import { Badge, Card, type BadgeTone } from '@/components/ui';
import { DECISION_LABEL, EXECUTION_LABEL } from '@/features/approvals/format';
import { SyncStatus } from '@/features/erp/SyncStatus';
import { VerificationBadge } from '@/features/erp/VerificationBadge';
import { formatDateTime } from './format';

const DECISION_TONE: Record<Approval['decision'], BadgeTone> = { APPROVE: 'success', REJECT: 'danger', REQUEST_CHANGES: 'warning' };
const EXEC_TONE: Record<Execution['status'], BadgeTone> = { PENDING: 'neutral', RUNNING: 'info', SUCCEEDED: 'success', FAILED: 'danger' };

export function ApprovalsExecutions({ approvals, executions }: { approvals: Approval[]; executions: Execution[] }) {
  return (
    <Card className="divide-y divide-border">
      <section aria-labelledby="approvals-heading" className="px-5 py-4">
        <h2 id="approvals-heading" className="mb-2 text-base font-semibold">
          Approvals
        </h2>
        {approvals.length === 0 ? (
          <p className="text-sm text-muted">No approvals yet</p>
        ) : (
          <ul className="space-y-3">
            {approvals.map((a) => (
              <li key={a.id} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={DECISION_TONE[a.decision]}>{DECISION_LABEL[a.decision]}</Badge>
                  <span className="font-mono text-xs text-muted">{a.recommendation_id}</span>
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 text-muted">
                  <span>{a.decided_by}</span>
                  <time dateTime={a.decided_at}>{formatDateTime(a.decided_at)}</time>
                </p>
                {a.comments && <p className="mt-1">{a.comments}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section data-tour="executions" aria-labelledby="executions-heading" className="px-5 py-4">
        <h2 id="executions-heading" className="mb-2 text-base font-semibold">
          Executions
        </h2>
        {executions.length === 0 ? (
          <p className="text-sm text-muted">No executions yet</p>
        ) : (
          <ul className="space-y-3">
            {executions.map((e) => (
              <li key={e.id} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={EXEC_TONE[e.status]}>{EXECUTION_LABEL[e.status]}</Badge>
                  <span className="font-mono text-xs text-muted">{e.id}</span>
                </div>
                <p className="mt-1 flex flex-wrap gap-x-3 text-muted">
                  {e.started_at ? (
                    <span>
                      Started <time dateTime={e.started_at}>{formatDateTime(e.started_at)}</time>
                    </span>
                  ) : (
                    <span>Not started</span>
                  )}
                  {e.finished_at && (
                    <span>
                      Finished <time dateTime={e.finished_at}>{formatDateTime(e.finished_at)}</time>
                    </span>
                  )}
                </p>
                <div className="mt-1">
                  <SyncStatus execution={e} />
                </div>
                <div className="mt-1">
                  <VerificationBadge execution={e} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
