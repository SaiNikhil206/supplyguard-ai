import { Link } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import type { RiskCaseDetail } from '@/api/types';
import { Card, CardBody, CardHeader, CardTitle, Money } from '@/components/ui';
import { OPTION_LABEL, sortedRecommendations, unsupportedReason } from '@/features/approvals/format';

const linkClass =
  'inline-flex min-h-6 items-center gap-1 rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export function AiRecommendationsLink({ caseId }: { caseId: string }) {
  return (
    <Link className={linkClass} to={`/recommendations?case=${encodeURIComponent(caseId)}`}>
      Review in AI Recommendations <span aria-hidden="true">→</span>
    </Link>
  );
}

export function RecommendationsSummary({ detail }: { detail: RiskCaseDetail }) {
  const n = detail.recommendations.length;
  // The API returns every round: only the latest one is still on offer.
  const round = Math.max(1, ...detail.recommendations.map((r) => r.round ?? 1));
  const open = sortedRecommendations(detail).filter(
    (r) => (r.round ?? 1) === round && r.status !== 'REJECTED' && r.status !== 'CHANGES_REQUESTED',
  );
  const top = open[0]?.rank === 1 && !unsupportedReason(open[0]) ? open[0] : null;
  const ready = open.filter((r) => !unsupportedReason(r)).length;
  const days = top?.estimated_lead_time_days;
  return (
    <Card role="region" aria-labelledby="recs-heading">
      <CardHeader>
        <CardTitle id="recs-heading">Recommendations</CardTitle>
      </CardHeader>
      <CardBody className="space-y-3 text-sm">
        <div>
          <p>{n === 0 ? 'No recommendations yet' : `${n} recovery option${n === 1 ? '' : 's'} proposed`}</p>
          {n > 0 && detail.status === 'PENDING_APPROVAL' && <p className="text-13 text-muted">{ready} ready to approve</p>}
        </div>
        {top && (
          <div className="rounded-md border border-primary/40 p-3">
            <p className="text-13 font-medium text-primary">Recommended</p>
            <p className="font-medium">{OPTION_LABEL[top.option_type]}</p>
            <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-2">
              <div>
                <dt className="text-13 text-muted">Lead time</dt>
                <dd className="num">{days == null ? 'Not provided' : `${days} day${days === 1 ? '' : 's'}`}</dd>
              </div>
              <div>
                <dt className="text-13 text-muted">Extra cost</dt>
                <dd>
                  <Money value={top.estimated_cost_delta} />
                </dd>
              </div>
            </dl>
          </div>
        )}
        {detail.no_viable_option_reason && (
          <p className="flex items-start gap-2">
            <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              <span className="font-semibold">No viable option: </span>
              {detail.no_viable_option_reason}
            </span>
          </p>
        )}
        <AiRecommendationsLink caseId={detail.id} />
      </CardBody>
    </Card>
  );
}
