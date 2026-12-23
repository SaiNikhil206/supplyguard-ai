import { useId, useState } from 'react';
import { ChevronDown, LifeBuoy } from 'lucide-react';
import type { Connection } from '@/api/admin/integrations';
import { Alert, AlertDescription } from '@/components/ui';
import { cn } from '@/lib/utils';
import { relativeTime } from './relativeTime';
import { STATUS_META } from './statusMeta';
import { Ago, Fact, Facts, StateBadge, SystemCard } from './SystemCard';

export function ConnectionCard({ connection: c }: { connection: Connection }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const meta = STATUS_META[c.status];
  return (
    <SystemCard
      data-testid={`connection-${c.id}`}
      title="Boomi connection"
      description="Where disruption events are published"
      badge={<StateBadge tone={meta.tone} label={meta.label} />}
    >
      <Facts>
        <Fact label="Name">{c.name}</Fact>
        <Fact label="Type">boomi</Fact>
        <Fact label="Latency">{c.latency_ms === null ? 'Not measured' : `${c.latency_ms} ms`}</Fact>
        <Fact label="Last sync">
          <Ago iso={c.last_success_at} />
        </Fact>
        <Fact label="Last error">
          {c.last_error ? (
            <button
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen((o) => !o)}
              className="inline-flex min-h-6 items-center gap-1 rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
              {open ? 'Hide last error' : 'Show last error'}
            </button>
          ) : (
            'None'
          )}
        </Fact>
      </Facts>
      {c.last_error && open && (
        <div id={panelId} className="mt-3 space-y-1 rounded-md border border-danger-line bg-danger-soft p-3 text-sm">
          <p>{c.last_error.message}</p>
          <p className="text-13 text-muted">
            Error code <code className="font-mono">{c.last_error.code}</code>, {relativeTime(c.last_error.at)}
          </p>
        </div>
      )}
      {c.fallback_note && (
        <Alert variant="info" className="mt-3 text-sm">
          <LifeBuoy className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{c.fallback_note}</AlertDescription>
        </Alert>
      )}
    </SystemCard>
  );
}
