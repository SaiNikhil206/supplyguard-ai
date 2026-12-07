import { AlertTriangle, CheckCircle2, Database, XCircle } from 'lucide-react';
import { Badge, Card, CardBody, CardDescription, CardFooter, CardHeader, CardTitle, Skeleton } from '@/components/ui';
import { formatTime } from '@/features/approvals/format';
import { ERP_STATUS_META, useErpStatus } from '@/features/erp/api';
import { cn } from '@/lib/utils';

const ICON = { connected: CheckCircle2, degraded: AlertTriangle, down: XCircle } as const;

/** ERP connection card (R-18). Name and type come from the API; nothing ERP-specific is hard-coded. */
export function ErpCard({ className }: { className?: string }) {
  const { data, isPending, isError } = useErpStatus();
  const Icon = data ? ICON[data.status] : null;
  return (
    <Card data-testid="erp-card" className={cn('flex flex-col rounded-2xl', className)} role="region" aria-label="ERP connection">
      <CardHeader className="items-start">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-muted ring-1 ring-border">
            <Database className="h-5 w-5" />
          </span>
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-base leading-tight">ERP connection</CardTitle>
            <CardDescription className="text-xs">Where approved changes are written</CardDescription>
          </div>
        </div>
        {data && Icon && (
          <Badge tone={ERP_STATUS_META[data.status].tone}>
            <Icon aria-hidden="true" />
            {ERP_STATUS_META[data.status].label}
          </Badge>
        )}
      </CardHeader>
      <CardBody className="flex-1">
        {isPending && <Skeleton className="h-16 w-full" />}
        {isError && <p className="text-sm text-muted">ERP status unknown.</p>}
        {data && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item label="Name" value={data.display_name} />
            <Item label="Type" value={data.erp_type} />
            <Item label="Last sync" value={data.last_sync_at ? formatTime(data.last_sync_at) : 'never'} />
            <Item label="Latency" value={data.latency_ms == null ? '-' : `${data.latency_ms} ms`} />
          </dl>
        )}
      </CardBody>
      {data && (
        <CardFooter className="items-start text-sm">
          <span className="text-xs text-muted">Last error</span>
          <span className={cn('min-w-0 flex-1 truncate', data.last_error ? 'text-danger' : 'text-muted')} title={data.last_error || undefined}>
            {data.last_error || 'None'}
          </span>
        </CardFooter>
      )}
    </Card>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
