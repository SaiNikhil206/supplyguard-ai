import { OctagonAlert, TriangleAlert, CircleAlert, CircleCheck } from 'lucide-react';
import { useRiskCases } from '@/api/queries';
import type { Severity } from '@/api/types';
import { StatStrip } from '@/components/patterns/StatStrip';
import { SEV_META } from '../ui';

const ICON = { CRITICAL: OctagonAlert, HIGH: TriangleAlert, MEDIUM: CircleAlert, LOW: CircleCheck } as const;
// No `tone` on the strip: that would draw a coloured tile. Only the 16 px icon carries the colour.
const ICON_COLOUR: Record<Severity, string> = { CRITICAL: 'text-danger', HIGH: 'text-high', MEDIUM: 'text-warning', LOW: 'text-success' };
const ORDER: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

function useSeverityCount(severity: Severity, pollMs: number) {
  const { data, isPending } = useRiskCases({ severity, page_size: 1 }, { refetchInterval: pollMs });
  return { count: data?.count, isPending };
}

/** Four severity counters that double as filters (click again to clear). */
export function SeveritySummary({
  severity,
  onSeverity,
  pollMs,
}: {
  severity: Severity | undefined;
  onSeverity: (s: Severity | undefined) => void;
  pollMs: number;
}) {
  const counts: Record<Severity, ReturnType<typeof useSeverityCount>> = {
    CRITICAL: useSeverityCount('CRITICAL', pollMs),
    HIGH: useSeverityCount('HIGH', pollMs),
    MEDIUM: useSeverityCount('MEDIUM', pollMs),
    LOW: useSeverityCount('LOW', pollMs),
  };
  return (
    <StatStrip
      aria-label="Severity"
      loading={ORDER.some((s) => counts[s].isPending) ? ORDER.length : undefined}
      items={ORDER.map((s) => {
        const Icon = ICON[s];
        const label = SEV_META[s].label;
        return {
          id: s,
          label,
          value: counts[s].count ?? '-',
          icon: <Icon className={ICON_COLOUR[s]} />,
          pressed: severity === s,
          ariaLabel: label,
          onClick: () => onSeverity(severity === s ? undefined : s),
        };
      })}
    />
  );
}
