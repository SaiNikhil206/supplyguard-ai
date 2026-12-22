import { useQueryClient } from "@tanstack/react-query";
import { Plug, RefreshCw } from "lucide-react";
import {
  type Connection,
  type ConnectionStatus,
  type IntegrationStatus,
  integrationsQueryKey,
  useIntegrationStatus,
} from "@/api/admin/integrations";
import { Button, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { ConnectionCard } from "@/features/admin/integrations/ConnectionCard";
import { ErpCard } from "@/features/admin/integrations/ErpCard";
import { HealthHero } from "@/features/admin/integrations/HealthHero";
import { relativeTime } from "@/features/admin/integrations/relativeTime";
import { describeError } from "@/features/admin/ui/errors";
import { GRID_FILL, fillSpan } from "@/features/admin/ui/gridFill";
import { type ErpConnectionStatus, useErpStatus } from "@/features/erp/api";

const ERP_TO_CONNECTION: Record<ErpConnectionStatus, ConnectionStatus> = {
  connected: "UP",
  degraded: "DEGRADED",
  down: "DOWN",
};

// Status grid columns: 1 -> 2 -> 3 -> 4. fillSpan spreads the last row so no card is orphaned.
const STATUS_COLS = { base: 1, md: 2, xl: 3, "2xl": 4 } as const;

function EventCounts({ counts }: { counts: IntegrationStatus["events_24h"] }) {
  const items: [string, number, string][] = [
    ["Received", counts.RECEIVED, "events-received"],
    ["Published", counts.PUBLISHED, "events-published"],
    ["Publish failed", counts.PUBLISH_FAILED, "events-publish-failed"],
    ["Needs data correction", counts.needs_data_correction, "events-needs-correction"],
  ];
  return (
    <section aria-label="Events in the last 24 hours" className="space-y-2">
      <div>
        <h2 className="text-sm font-semibold">Events, last 24 hours</h2>
        <p className="text-xs text-muted">
          Disruption events received from Boomi and what happened to them.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map(([label, n, id]) => (
          <div key={id} data-testid={id} className="rounded-2xl border border-border bg-card p-4">
            <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function IntegrationCenter() {
  const q = useIntegrationStatus();
  const qc = useQueryClient();
  const data = q.data;
  const erp = useErpStatus();
  // The header counts what the grid shows: the ERP card plus the Boomi connections.
  const heroConnections: Connection[] = data
    ? [
        ...(erp.data
          ? [
              {
                id: "CON-ERP",
                name: erp.data.display_name,
                kind: "MOCK_ERP",
                status: ERP_TO_CONNECTION[erp.data.status],
                latency_ms: erp.data.latency_ms,
                last_success_at: erp.data.last_sync_at,
                last_error: null,
                fallback_note: null,
              } satisfies Connection,
            ]
          : []),
        ...data.connections,
      ]
    : [];
  const err = q.isError
    ? describeError(q.error, "Only tenant admins can view integration status.")
    : null;

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Platform"
        title="Integration Center"
        description="Live status of the Boomi services and systems SupplyGuard depends on."
        meta={data ? <span>Checked <strong>{data.checked_at ? relativeTime(data.checked_at) : "never"}</strong></span> : undefined}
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
          <Skeleton className="h-44 w-full rounded-2xl" />
          <div className={GRID_FILL}>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={fillSpan(i, 6, STATUS_COLS)}>
                <Skeleton className="h-44 w-full rounded-2xl" />
              </div>
            ))}
          </div>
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

      {data && data.connections.length === 0 && (
        <>
          <ErpCard />
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Plug className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-semibold">No integrations configured</h2>
          <p className="max-w-sm text-sm text-muted">
            Connections appear here once the tenant integrations are set up.
          </p>
        </div>
        </>
      )}

      {data && data.connections.length > 0 && (
        <>
          <HealthHero
            connections={heroConnections}
            checkedAt={data.checked_at}
          />
          <section aria-labelledby="systems-heading" className="space-y-3">
            <div>
              <h2 id="systems-heading" className="text-sm font-semibold">
                Systems and services
              </h2>
              <p className="text-xs text-muted">
                {data.connections.length + 1} monitored: the ERP plus Boomi
                connections, each with status, latency and last success.
              </p>
            </div>
            <div data-testid="status-grid" className={GRID_FILL}>
              <div
                data-testid="status-cell"
                className={`${fillSpan(0, data.connections.length + 1, STATUS_COLS)} flex`}
              >
                <ErpCard className="w-full" />
              </div>
              {data.connections.map((c, i) => (
                <div
                  key={c.id}
                  data-testid="status-cell"
                  className={`${fillSpan(i + 1, data.connections.length + 1, STATUS_COLS)} flex`}
                >
                  <ConnectionCard connection={c} />
                </div>
              ))}
            </div>
          </section>
          <EventCounts counts={data.events_24h} />
          <p className="text-xs text-muted">
            The backend reports Boomi connectivity and event counts only; other
            services (Event Streams, Agentstudio, Flow) are not yet monitored here.
          </p>
        </>
      )}
    </section>
  );
}
