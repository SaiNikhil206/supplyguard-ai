import type { ReactNode } from 'react';
import type { DisruptionEvent } from '@/api/types';
import { Card, CardBody, CardHeader, CardTitle, SeverityBadge } from '@/components/ui';
import { CopyButton } from './CopyButton';
import { eventTypeLabel, formatDateTime, formatDuration } from './format';

export function EventCard({ event }: { event: DisruptionEvent }) {
  const rows: [string, ReactNode][] = [
    ['Event type', eventTypeLabel(event.event_type)],
    ['Severity', <SeverityBadge key="s" severity={event.severity} />],
    ['Event time', <time key="t" dateTime={event.event_time}>{formatDateTime(event.event_time)}</time>],
    ['Expected duration', formatDuration(event.expected_duration_hours)],
    ['Source system', event.source_system],
    ['Event ID', <span key="i" className="font-mono text-xs">{event.event_id}</span>],
    [
      'Correlation ID',
      <span key="c" className="flex flex-wrap items-center gap-1">
        <span className="break-all font-mono text-xs">{event.correlation_id}</span>
        <CopyButton value={event.correlation_id} label="Copy correlation ID" />
      </span>,
    ],
  ];
  return (
    <Card role="region" aria-labelledby="event-heading">
      <CardHeader>
        <CardTitle id="event-heading">Disruption event</CardTitle>
      </CardHeader>
      <CardBody>
        <p className="mb-3 text-sm">{event.description}</p>
        <dl className="divide-y divide-border text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-3 py-2 last:pb-0">
              <dt className="text-13 text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </CardBody>
    </Card>
  );
}
