import { Link } from 'react-router-dom';
import type { RiskCaseDetail } from '@/api/types';
import { formatMoney, PageHeader, SeverityBadge } from '@/components/ui';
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
  const orders = detail.affected_po_count;
  // Before the analysis, a zero is a placeholder and must not read as a result.
  const unknown = orders === 0 && (detail.status === 'RECEIVED' || detail.status === 'ANALYZING');
  const exposure = unknown && Number(detail.exposure.amount) === 0 ? null : formatMoney(detail.exposure);

  return (
    <PageHeader
      title={caseName(detail)}
      description={
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-13">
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
      }
      meta={
        <>
          <SeverityBadge severity={detail.severity} />
          <span className="num font-medium">{detail.id}</span>
          <dl className="flex gap-8">
            <div>
              <dt>Exposure</dt>
              <dd data-testid="header-exposure" className={exposure ? 'num text-2xl font-semibold text-foreground' : 'text-sm text-foreground'}>
                {exposure ?? 'Not known yet'}
              </dd>
            </div>
            <div>
              <dt>Purchase orders</dt>
              <dd className={unknown ? 'text-sm text-foreground' : 'num text-2xl font-semibold text-foreground'}>
                {unknown ? 'Not known yet' : orders}
              </dd>
            </div>
          </dl>
        </>
      }
    >
      <div data-testid="compact-stepper" className="rounded-lg border border-border bg-card px-5 py-4 shadow-soft lg:px-6">
        <StageRail status={detail.status} variant="full" times={times} />
      </div>
    </PageHeader>
  );
}
