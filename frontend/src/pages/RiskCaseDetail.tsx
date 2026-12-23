import { Link, useParams } from 'react-router-dom';
import { useRiskCase } from '@/api/queries';
import { ApiError } from '@/api/client';
import { Card, CardBody, CardHeader, CardTitle, ErrorState } from '@/components/ui';
import { useCrumbLabel } from '@/layout/crumbLabel';
import { AffectedPosTable } from '@/features/risk/detail/AffectedPosTable';
import { AnalysisSlot } from '@/features/risk/detail/AnalysisSlot';
import { ApprovalsExecutions } from '@/features/risk/detail/ApprovalsExecutions';
import { CaseDetailSkeleton } from '@/features/risk/detail/CaseDetailSkeleton';
import { CaseActionBar } from '@/features/risk/detail/CaseActionBar';
import { CaseHeader } from '@/features/risk/detail/CaseHeader';
import { ImpactChainCard } from '@/features/risk/detail/ImpactChainCard';
import { EventCard } from '@/features/risk/detail/EventCard';
import { AiRecommendationsLink, RecommendationsSummary } from '@/features/risk/detail/RecommendationsSummary';
import { StatusTimeline } from '@/features/risk/detail/StatusTimeline';

export default function RiskCaseDetail() {
  const { id } = useParams<{ id: string }>();
  const q = useRiskCase(id);
  useCrumbLabel(q.data?.id);

  if (q.isPending) {
    return (
      <div className="min-w-0">
        <CaseDetailSkeleton />
      </div>
    );
  }
  if (q.isError) {
    const err = q.error;
    const api = err instanceof ApiError ? err : null;
    if (api?.status === 404) {
      return (
        <div>
          <ErrorState title="Risk case not found" message={`No risk case with id ${id} exists for your tenant.`} />
          <p className="text-center">
            <Link className="text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" to="/risk">
              ← Back to Risk Command Center
            </Link>
          </p>
        </div>
      );
    }
    return (
      <div>
        <ErrorState
          message={err.message || 'Could not load this risk case.'}
          correlationId={api?.correlationId ?? undefined}
          onRetry={() => void q.refetch()}
        />
      </div>
    );
  }

  const d = q.data;
  // Nothing to decide yet: one card says so instead of three empty ones.
  const quiet = !d.recommendations.length && !d.approvals.length && !d.executions.length && !d.no_viable_option_reason;
  const orders = <AffectedPosTable pos={d.affected_pos} flags={d.data_quality_flags} />;
  const event = <EventCard event={d.event} />;
  const history = <StatusTimeline status={d.status} timeline={d.timeline} />;
  // Without an analysis the left column is short: it takes the event, and the order table stays in it.
  const eventLeft = !d.analysis && !quiet;
  return (
    <div className="min-w-0 animate-in fade-in-0 space-y-5 duration-300">
      <CaseHeader detail={d} />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="min-w-0 space-y-5">
          <AnalysisSlot caseId={d.id} status={d.status} analysis={d.analysis} />
          <ImpactChainCard caseId={d.id} />
          {!d.analysis && orders}
          {eventLeft && event}
          {quiet && d.timeline.length > 0 && history}
        </div>
        <div className="min-w-0 space-y-5">
          {quiet ? (
            <Card data-tour="executions" role="region" aria-labelledby="decision-heading">
              <CardHeader>
                <CardTitle id="decision-heading">Recovery and decision</CardTitle>
              </CardHeader>
              <CardBody className="space-y-3 text-sm">
                <p className="text-muted">No recovery options, approvals or executions yet.</p>
                <AiRecommendationsLink caseId={d.id} />
              </CardBody>
            </Card>
          ) : (
            <RecommendationsSummary detail={d} />
          )}
          {!eventLeft && event}
          {!quiet && history}
          {!quiet && <ApprovalsExecutions approvals={d.approvals} executions={d.executions} />}
        </div>
      </div>
      {/* With an analysis the story is long, so the order table takes the full width below both columns. */}
      {d.analysis && orders}
      <CaseActionBar detail={d} />
    </div>
  );
}
