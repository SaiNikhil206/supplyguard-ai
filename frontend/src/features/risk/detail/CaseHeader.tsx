import { Link } from 'react-router-dom';
import type { RiskCaseDetail } from '@/api/types';
import { formatMoney, SeverityBadge } from '@/components/ui';
import { StageRail } from '@/components/patterns/StageRail';
import { caseStage } from '@/lib/caseStage';
import { caseName } from '@/lib/caseText';
import { eventTypeLabel, formatDateTime, formatShortDateTime, STATE_LABELS } from './format';

/** When each of the five stages happened, only where the case data says so. */
function stageTimes(d: RiskCaseDetail): (string | undefined)[] {
  const last = (values: (string | null | undefined)[]) => values.filter((v): v is string => !!v).sort().reverse()[0];
  return [
    d.created_at,
    d.timeline.find((t) => t.action === 'analysis.recorded' || t.detail.startsWith('ANALYZING ->'))?.at,
    last(d.approvals.map((a) => a.decided_at)),
    last(d.executions.map((e) => e.finished_at)),
    undefined,
  ];
}

export function CaseHeader({ detail }: { detail: RiskCaseDetail }) {
  const { stage } = caseStage(detail.status);
  const times = stageTimes(detail).map((at, i) => {
    // The current stage names the exact state ("Approved" and "Executing" share one stage).
    // Not where the label would only repeat the stage name.
    if (i === stage - 1 && detail.status !== 'RECOVERED') return <span key="now" data-status={detail.status}>{STATE_LABELS[detail.status]}</span>;
    return i < stage && at ? <time key={at} dateTime={at}>{formatShortDateTime(at)}</time> : undefined;
  });
  const orders = new Set(detail.affected_pos.map((p) => p.po_id)).size;
  // Before the analysis, a zero is a placeholder and must not read as a result.
  const unknown = orders === 0 && (detail.status === 'RECEIVED' || detail.status === 'ANALYZING');
  const exposure = unknown && Number(detail.exposure.amount) === 0 ? null : formatMoney(detail.exposure);

  return (
    <header className="rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4 p-5 lg:px-6">
        <div className="min-w-0 flex-1 basis-80 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={detail.severity} />
            <span className="num text-13 font-medium text-muted">{detail.id}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-[-0.022em] text-foreground sm:text-3xl">{caseName(detail)}</h1>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-13 text-muted">
            <Link
              className="inline-flex min-h-6 items-center rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              to={`/suppliers/${detail.supplier_id}`}
            >
              {detail.supplier_name ?? detail.supplier_id}
            </Link>
            <span>{eventTypeLabel(detail.event_type)}</span>
            <span>
              Created <time dateTime={detail.created_at}>{formatDateTime(detail.created_at)}</time>
            </span>
            <span>
              Updated <time dateTime={detail.updated_at}>{formatDateTime(detail.updated_at)}</time>
            </span>
          </p>
        </div>
        <dl className="flex gap-10">
          <div>
            <dt className="text-13 text-muted">Exposure</dt>
            <dd data-testid="header-exposure" className={exposure ? 'num mt-1 text-2xl font-semibold' : 'mt-1 text-sm'}>
              {exposure ?? 'Not known yet'}
            </dd>
          </div>
          <div>
            <dt className="text-13 text-muted">Purchase orders</dt>
            <dd className={unknown ? 'mt-1 text-sm' : 'num mt-1 text-2xl font-semibold'}>{unknown ? 'Not known yet' : orders}</dd>
          </div>
        </dl>
      </div>
      <div data-testid="compact-stepper" className="border-t border-border px-5 py-4 lg:px-6">
        <StageRail status={detail.status} variant="full" times={times} />
      </div>
    </header>
  );
}
