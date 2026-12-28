import { Skeleton } from '@/components/ui';
import { ERP_STATUS_META, useErpStatus } from '@/features/erp/api';
import { cn } from '@/lib/utils';
import { Ago, Fact, Facts, StateBadge, SystemCard } from './SystemCard';

const TONE = { connected: 'success', degraded: 'warning', down: 'danger' } as const;

/** ERP connection card (R-18). Name and type come from the API; nothing ERP-specific is hard-coded. */
export function ErpCard({ className }: { className?: string }) {
  const { data, isPending, isError } = useErpStatus();
  return (
    <SystemCard
      data-testid="erp-card"
      role="region"
      aria-label="ERP connection"
      className={className}
      title="ERP connection"
      description="Where approved changes are written"
      badge={data && !isError && <StateBadge tone={TONE[data.status]} label={ERP_STATUS_META[data.status].label} />}
    >
      {isPending && <Skeleton className="h-24 w-full" />}
      {isError && <p className="text-sm text-muted">ERP status unknown.</p>}
      {data && !isError && (
        <Facts>
          <Fact label="Name">{data.display_name}</Fact>
          <Fact label="Type">{data.erp_type}</Fact>
          <Fact label="Latency">{data.latency_ms == null ? 'Not measured' : `${data.latency_ms} ms`}</Fact>
          <Fact label="Last sync">
            <Ago iso={data.last_sync_at} />
          </Fact>
          <Fact label="Last error">
            <span className={cn(data.last_error && 'text-danger')}>{data.last_error || 'None'}</span>
          </Fact>
        </Facts>
      )}
    </SystemCard>
  );
}
