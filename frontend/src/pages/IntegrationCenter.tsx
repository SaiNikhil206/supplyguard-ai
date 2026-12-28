import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plug, RefreshCw } from 'lucide-react';
import {
  type ConnectionStatus,
  type IntegrationStatus,
  integrationsQueryKey,
  useIntegrationStatus,
} from '@/api/admin/integrations';
import { StatStrip } from '@/components/patterns';
import { Button, ErrorState, PageHeader, Skeleton } from '@/components/ui';
import { ConnectionCard } from '@/features/admin/integrations/ConnectionCard';
import { ErpCard } from '@/features/admin/integrations/ErpCard';
import { OverallState } from '@/features/admin/integrations/OverallState';
import type { Health } from '@/features/admin/integrations/health';
import { Ago } from '@/features/admin/integrations/SystemCard';
import { describeError } from '@/features/admin/ui/errors';
import { FLOW_CELL, FLOW_GRID } from '@/features/admin/ui/flow';
import { type ErpConnectionStatus, useErpStatus } from '@/features/erp/api';

const BOOMI_HEALTH: Record<ConnectionStatus, Health> = {
  UP: 'healthy',
  DEGRADED: 'degraded',
  DOWN: 'down',
  FALLBACK: 'unconfigured',
};

const ERP_HEALTH: Record<ErpConnectionStatus, Health> = {
  connected: 'healthy',
  degraded: 'degraded',
  down: 'down',
};

/** A warning mark only where there is something to act on. */
const flag = (n: number, tone: 'danger' | 'warning') =>
  n > 0 ? { icon: <AlertTriangle />, tone } : {};

function EventCounts({ counts }: { counts: IntegrationStatus['events_24h'] }) {
  return (
    <section aria-label="Events in the last 24 hours" className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Events, last 24 hours</h2>
        <p className="text-13 text-muted">Disruption events received from Boomi and what happened to them.</p>
      </div>
      <StatStrip
        items={[
          { label: 'Received', value: counts.RECEIVED, testId: 'events-received' },
          { label: 'Published', value: counts.PUBLISHED, testId: 'events-published' },
          { label: 'Publish failed', value: counts.PUBLISH_FAILED, testId: 'events-publish-failed', ...flag(counts.PUBLISH_FAILED, 'danger') },
          {
            label: 'Needs data correction',
            value: counts.needs_data_correction,
            testId: 'events-needs-correction',
            ...flag(counts.needs_data_correction, 'warning'),
          },
        ]}
      />
    </section>
  );
}

export default function IntegrationCenter() {
  const q = useIntegrationStatus();
  const qc = useQueryClient();
  const data = q.data;
  const erp = useErpStatus();
  const boomi = data?.connections[0];
  const erpHealth: Health = erp.data && !erp.isError ? ERP_HEALTH[erp.data.status] : 'unknown';
  const err = q.isError
    ? describeError(q.error, "Only tenant admins can view integration status.")
    : null;

  return (
    <section className="space-y-6">
      <PageHeader
        title="Integration Center"
        description="Live status of the Boomi services and systems SupplyGuard depends on."
        meta={data ? <span>Checked <Ago iso={data.checked_at} /></span> : undefined}
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={q.isFetching}
            onClick={() =>
              void qc.invalidateQueries({ queryKey: integrationsQueryKey })
            }
          >
            {!q.isFetching && (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Refresh
          </Button>
        }
      />

      {q.isPending && (
        <div role="status" aria-busy="true" className="space-y-6">
          <span className="sr-only">Loading integration status</span>
          <Skeleton className="h-20 w-full rounded-lg" />
          <div className={FLOW_GRID}>
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className={FLOW_CELL}>
                <Skeleton className="h-64 w-full rounded-lg" />
              </div>
            ))}
          </div>
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      )}

      {q.isError && <ErpCard />}

      {q.isError && (
        <ErrorState
          title={err!.title}
          message={err!.message}
          correlationId={err?.correlationId}
          onRetry={err!.retryable ? () => void q.refetch() : undefined}
        />
      )}

      {data && !q.isError && data.connections.length === 0 && (
        <>
          <ErpCard />
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-card/40 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Plug className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold">No integrations configured</h2>
          <p className="max-w-sm text-sm text-muted">
            Connections appear here once the tenant integrations are set up.
          </p>
          <Button variant="secondary" size="sm" onClick={() => void q.refetch()}>Check again</Button>
        </div>
        </>
      )}

      {data && !q.isError && data.connections.length > 0 && (
        <>
          {erp.isPending ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : (
            <OverallState erp={erpHealth} boomi={BOOMI_HEALTH[boomi!.status]} />
          )}
          <section aria-labelledby="systems-heading" className="space-y-3">
            <h2 id="systems-heading" className="text-sm font-semibold">
              Connections
            </h2>
            <div data-testid="status-grid" className={FLOW_GRID}>
              <div
                data-testid="status-cell"
                className={`${FLOW_CELL} flex`}
              >
                <ErpCard className="w-full" />
              </div>
              {data.connections.map((c) => (
                <div
                  key={c.id}
                  data-testid="status-cell"
                  className={`${FLOW_CELL} flex`}
                >
                  <ConnectionCard connection={c} />
                </div>
              ))}
            </div>
          </section>
          <EventCounts counts={data.events_24h} />
          <p className="text-13 text-muted">
            Only the ERP and Boomi connections are reported. Event Streams, Agentstudio and Flow are not monitored here yet.
          </p>
        </>
      )}
    </section>
  );
}
