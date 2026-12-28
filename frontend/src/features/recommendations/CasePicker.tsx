import { Link, Navigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { Button, EmptyState, ErrorState, Skeleton } from '@/components/ui';
import { useRiskCases } from '@/api/queries';

import { PICKABLE } from './pickable';

export function CasePicker() {
  const q = useRiskCases();
  if (q.isPending)
    return (
      <div role="status" aria-label="Loading cases" aria-busy="true" className="grid gap-5">
        <Skeleton className="h-[68px] rounded-lg" />
        <Skeleton className="h-72 rounded-lg" />
      </div>
    );
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  const cases = q.data.results.filter((c) => PICKABLE.includes(c.status));
  if (cases.length === 0)
    return (
      <EmptyState
        icon={<Sparkles />}
        title="No cases with recommendations"
        description="Cases appear here once the AI has produced recovery options."
        action={
          <Button asChild variant="secondary" size="sm">
            <Link to="/risk">Open Risk Command Center</Link>
          </Button>
        }
      />
    );
  // Open with the first waiting case selected (kept in the URL so reload/back work).
  return <Navigate replace to={`?case=${encodeURIComponent(cases[0].id)}`} />;
}
