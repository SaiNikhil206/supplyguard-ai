import { Link } from 'react-router-dom';
import { useRiskCases } from '@/api/queries';
import type { SupplierDisruption } from '@/api/types';
import { StageRail } from '@/components/patterns';
import { Button, Card, EmptyState, SeverityBadge } from '@/components/ui';
import { eventTypeLabel, plainText } from '@/lib/caseText';
import { dayTimeLabel } from './dates';

function Rows({ items }: { items: SupplierDisruption[] }) {
  // The history carries no case status, so it is looked up in the case list. No match, no rail.
  const cases = useRiskCases({ page_size: 100 }).data?.results;
  return (
    <ul aria-label="Disruption history" className="divide-y divide-border border-t border-border">
      {items.map((d) => {
        const status = cases?.find((c) => c.id === d.risk_case_id)?.status;
        return (
          <li key={d.event_id} className="space-y-2 px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium">{eventTypeLabel(d.event_type)}</span>
              <SeverityBadge severity={d.severity} />
            </div>
            <p className="text-13 text-muted">
              <span>{plainText(d.description)}</span>
              <time dateTime={d.event_time} className="block">
                {dayTimeLabel(d.event_time)}
              </time>
            </p>
            <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
              <span>{status && <StageRail status={status} />}</span>
              {d.risk_case_id ? (
                <Link
                  className="inline-flex min-h-6 items-center rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  to={`/risk?case=${encodeURIComponent(d.risk_case_id)}`}
                >
                  View case {d.risk_case_id}
                </Link>
              ) : (
                <span className="text-13 text-muted">No case</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Disruptions of one supplier, newest first, each with how far its case is. */
export function DisruptionHistory({ items }: { items: SupplierDisruption[] }) {
  const sorted = [...items].sort((a, b) => new Date(b.event_time).getTime() - new Date(a.event_time).getTime());
  return (
    <Card className="flex flex-1 flex-col overflow-hidden">
      <div className="px-5 pb-3 pt-4">
        <h2 className="text-base font-semibold">Disruption history</h2>
        <p className="text-13 text-muted">Most recent first</p>
      </div>
      {sorted.length === 0 ? (
        <EmptyState
          compact
          title="No disruptions recorded"
          description="No disruption events have been logged for this supplier."
          action={
            <Button asChild variant="secondary" size="sm">
              <Link to="/risk">View all risk cases</Link>
            </Button>
          }
          className="flex-1 border-t border-border"
        />
      ) : (
        <Rows items={sorted} />
      )}
    </Card>
  );
}
