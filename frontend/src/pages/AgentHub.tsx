import { Bot } from 'lucide-react';
import { useAgents } from '@/api/queries';
import { ApiError } from '@/api/client';
import { PageHeader } from '@/components/patterns';
import { EmptyState, ErrorState } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';
import { AgentCard } from '@/features/agents/AgentCard';

export default function AgentHub() {
  const { data, isPending, isError, error, refetch } = useAgents();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Agents" title="Agents" description="Pick an agent to open its workspace." />
      {isPending && (
        <div data-testid="agents-loading" aria-busy="true" className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      )}
      {isError && (
        <ErrorState
          title="Could not load agents"
          message={error instanceof ApiError ? error.message : 'Please try again.'}
          onRetry={() => void refetch()}
        />
      )}
      {data && data.length === 0 && (
        <EmptyState icon={<Bot />} title="No agents available" description="No agents are enabled for this tenant." />
      )}
      {data && data.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((a) => (
            <AgentCard key={a.id} agent={a} />
          ))}
        </div>
      )}
    </div>
  );
}
