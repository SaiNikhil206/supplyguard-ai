import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, TriangleAlert } from 'lucide-react';
import { useRiskCase } from '@/api/queries';
import { Alert, AlertDescription, AlertTitle, Button, Card, EmptyState, ErrorState, Money, Skeleton } from '@/components/ui';
import { StageRail } from '@/components/patterns/StageRail';
import { SeverityTile } from '@/features/overview/SeverityTile';
import { caseName, plainText } from '@/lib/caseText';
import { humanize } from '@/lib/overviewStats';
import { cn } from '@/lib/utils';
import { ComparisonTable } from './ComparisonTable';
import { OptionCard } from './OptionCard';
import { isRecommended, latestRound } from './format';

// Side by side from 1280 px, never with an orphan card.
const COLUMNS: Record<number, string> = {
  1: '',
  2: 'md:grid-cols-2',
  3: 'md:grid-cols-2 xl:grid-cols-3 [&>*:last-child]:md:col-span-2 [&>*:last-child]:xl:col-span-1',
  4: 'md:grid-cols-2 2xl:grid-cols-4',
};

export function CaseRecommendations({ caseId }: { caseId: string }) {
  const q = useRiskCase(caseId);
  if (q.isPending)
    return (
      <div role="status" aria-label="Loading recommendations" aria-busy="true" className="space-y-5">
        <Skeleton className="h-[68px] rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
        <Skeleton className="h-60 rounded-lg" />
      </div>
    );
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  const c = q.data;
  const recs = latestRound(c.recommendations);
  const best = recs.find(isRecommended);
  const others = recs.filter((r) => r !== best);
  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
          <SeverityTile severity={c.severity} />
          <div className="min-w-0">
            <h2 className="line-clamp-2 font-semibold">{caseName(c)}</h2>
            <p className="text-13 text-muted">
              {c.id}, {humanize(c.severity).toLowerCase()} severity, <Money value={c.exposure} /> exposed
            </p>
          </div>
        </div>
        <StageRail status={c.status} />
        <Button asChild>
          <Link to={`/approvals?case=${encodeURIComponent(c.id)}`}>
            Go to approval
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </Card>
      {!c.analysis && recs.length > 0 && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Analysis pending</AlertTitle>
          <AlertDescription>
            The risk analysis has not arrived yet. These options are shown without its supporting summary.
          </AlertDescription>
        </Alert>
      )}
      {recs.length === 0 ? (
        c.no_viable_option_reason ? (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertTitle>No viable recovery option</AlertTitle>
            <AlertDescription>{plainText(c.no_viable_option_reason)}</AlertDescription>
          </Alert>
        ) : (
          <Card>
            <EmptyState icon={<Sparkles />} title="No recommendations yet" description="Recovery options appear here when the AI has finished this case." action={<Button asChild variant="secondary" size="sm"><Link to={`/risk/${c.id}`}>Open the case</Link></Button>} />
          </Card>
        )
      ) : (
        <>
          {/* Rank order in the DOM: the recommended option, the table, then the rest. */}
          {best && <OptionCard rec={best} />}
          {recs.length > 1 && (
            <Card role="region" aria-labelledby="compare-heading" className="overflow-hidden">
              <header className="px-5 pb-3 pt-4">
                <h2 id="compare-heading" className="text-base font-semibold">
                  Compare options
                </h2>
                <p className="text-13 text-muted">Lower is better for lead time and extra cost.</p>
              </header>
              <div className="border-t border-border">
                <ComparisonTable recs={recs} />
              </div>
            </Card>
          )}
          {others.length > 0 && (
            <div className={cn('grid gap-5', COLUMNS[Math.min(others.length, 4)])}>
              {others.map((r) => (
                <OptionCard key={r.id} rec={r} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
