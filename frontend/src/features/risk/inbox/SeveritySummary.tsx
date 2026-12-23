import { useRiskCases } from '@/api/queries';
import type { Severity } from '@/api/types';
import { StatStrip } from '@/components/patterns/StatStrip';
import { SeverityIcon } from '@/components/ui';
import { SEV_META } from '../ui';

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
        const label = SEV_META[s].label;
        return {
          id: s,
          label,
          value: counts[s].count ?? '-',
          icon: <SeverityIcon severity={s} />,
          pressed: severity === s,
          ariaLabel: label,
          onClick: () => onSeverity(severity === s ? undefined : s),
        };
      })}
    />
  );
}
