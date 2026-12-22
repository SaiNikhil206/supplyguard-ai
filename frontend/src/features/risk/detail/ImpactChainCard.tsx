import { useId } from 'react';
import { useImpactChain } from '@/api/queries';
import { ApiError } from '@/api/client';
import { Card, CardBody, CardHeader, CardTitle, ErrorState } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';
import { formatMoney } from '@/components/ui/Money';
import { ImpactTree } from './ImpactTree';
import { allNodes, asMoney, checkExposure, summaryText } from './impactChainModel';

export function ImpactChainCard({ caseId }: { caseId: string }) {
  const q = useImpactChain(caseId);
  const headingId = useId();
  const summaryId = useId();

  let body;
  if (q.isPending) {
    body = (
      <div role="status" aria-label="Loading impact chain" className="space-y-2">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-5/6" />
        <Skeleton className="h-11 w-2/3" />
      </div>
    );
  } else if (q.isError) {
    const api = q.error instanceof ApiError ? q.error : null;
    body = (
      <ErrorState
        title="Could not load the impact chain"
        message={q.error.message || 'The impact chain is unavailable right now.'}
        correlationId={api?.correlationId ?? undefined}
        onRetry={() => void q.refetch()}
        className="py-6"
      />
    );
  } else {
    const chain = q.data;
    const hasPos = allNodes(chain).some((n) => n.level === 'PURCHASE_ORDER');
    const check = checkExposure(chain);
    body = !hasPos ? (
      <p className="text-sm text-muted">No affected purchase orders, so there is no impact chain to show yet.</p>
    ) : (
      <div className="space-y-3">
        <p id={summaryId} className="sr-only">
          {summaryText(chain, formatMoney)}
        </p>
        <ImpactTree chain={chain} describedBy={summaryId} />
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3 text-sm">
          <span className="font-medium text-text">Total exposure</span>
          <span className="font-semibold tabular-nums" data-testid="chain-total">
            {formatMoney(chain.total_exposure)}
          </span>
        </div>
        {check.hasGap && (
          <p role="note" className="rounded-md border border-warning-line bg-warning-soft p-2 text-xs text-text" data-testid="chain-gap">
            Gap: purchase orders sum to {formatMoney(asMoney(check.poSum, check.currency))}, which is{' '}
            {formatMoney(asMoney(Math.abs(check.gap), check.currency))} {check.gap > 0 ? 'less' : 'more'} than the case exposure. Some exposure is not
            traced to a purchase order.
          </p>
        )}
      </div>
    );
  }

  return (
    <Card data-tour="impact-chain" role="region" aria-labelledby={headingId} className="rounded-2xl border-border/60">
      <CardHeader>
        <CardTitle id={headingId}>Impact chain</CardTitle>
        {q.isSuccess && <span className="text-xs text-muted">Event to customer orders</span>}
      </CardHeader>
      <CardBody>{body}</CardBody>
    </Card>
  );
}
