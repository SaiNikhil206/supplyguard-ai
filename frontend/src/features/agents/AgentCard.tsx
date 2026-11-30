import { Link } from 'react-router-dom';
import { ArrowRight, Bot } from 'lucide-react';
import { Badge, Card, type BadgeTone } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { AgentStatus, AgentSummary } from '@/api/types';
import { getAgentDef } from '@/agents/config';

const STATUS: Record<AgentStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
};

const UNKNOWN: { label: string; tone: BadgeTone } = { label: 'Unknown', tone: 'neutral' };

export function AgentCard({ agent }: { agent: AgentSummary }) {
  const def = getAgentDef(agent.id);
  const Icon = def?.icon ?? Bot;
  const entry = def?.sidebar[0]?.path ?? def?.basePath ?? '/agents';
  const status = STATUS[agent.status] ?? UNKNOWN;
  const inactive = agent.status !== 'ACTIVE';
  return (
    <Link
      to={entry}
      data-testid={`agent-card-${agent.id}`}
      className="group block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className={cn('flex h-full flex-col gap-4 p-6 transition-shadow group-hover:shadow-lg', inactive && 'opacity-90')}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon aria-hidden="true" className="h-6 w-6" />
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold text-foreground">{agent.name}</h2>
          {/* API description is the source of truth; AGENT_CONFIG only fills in when it is empty. */}
          <p className="text-sm text-muted">{agent.description || def?.description}</p>
        </div>
        {inactive && agent.status_reason && (
          <p className={cn('rounded-md border px-3 py-2 text-xs', agent.status === 'BLOCKED' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-warning/30 bg-warning/10 text-warning')}>
            {agent.status_reason}
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">
          Open agent <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </Card>
    </Link>
  );
}
