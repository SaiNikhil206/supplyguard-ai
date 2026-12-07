import { Database } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Card, CardBody, Skeleton } from '@/components/ui';
import { formatTime } from '@/features/approvals/format';
import { ERP_STATUS_META, useErpStatus } from '@/features/erp/api';

/** ERP connection card (R-18). Name and type come from the API; nothing ERP-specific is hard-coded. */
export function ErpCard({ className }: { className?: string }) {
  const { data, isPending, isError } = useErpStatus();
  return (
    <Card data-testid="erp-card" className={cn("rounded-2xl", className)} role="region" aria-label="ERP connection">
      <CardBody className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Database aria-hidden="true" className="h-4 w-4 text-muted" />
            ERP connection
          </h2>
          {data && <Badge tone={ERP_STATUS_META[data.status].tone}>{ERP_STATUS_META[data.status].label}</Badge>}
        </div>
        {isPending && <Skeleton className="h-16 w-full" />}
        {isError && <p className="text-sm text-muted">ERP status unknown.</p>}
        {data && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <Item label="Name" value={data.display_name} />
            <Item label="Type" value={data.erp_type} />
            <Item label="Last sync" value={data.last_sync_at ? formatTime(data.last_sync_at) : 'never'} />
            <Item label="Latency" value={data.latency_ms == null ? '-' : `${data.latency_ms} ms`} />
            <div className="col-span-2">
              <dt className="text-xs uppercase tracking-wide text-muted">Last error</dt>
              <dd className={data.last_error ? 'text-danger' : 'text-muted'}>{data.last_error || 'None'}</dd>
            </div>
          </dl>
        )}
      </CardBody>
    </Card>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
