import { OctagonAlert, TriangleAlert, CircleAlert, CircleCheck } from 'lucide-react';
import { useRiskCases } from '@/api/queries';
import type { Severity } from '@/api/types';
import { StatStrip, type StatStripTone } from '@/components/patterns/StatStrip';
import { SEV_META } from '../ui';

const ICON = { CRITICAL: OctagonAlert, HIGH: TriangleAlert, MEDIUM: CircleAlert, LOW: CircleCheck } as const;
const TONE: Record<Severity, StatStripTone> = { CRITICAL: 'danger', HIGH: 'high', MEDIUM: 'warning', LOW: 'success' };
const ORDER: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

function useSeverityCount(severity: Severity, pollMs: number) {
  return useRiskCases({ severity, page_size: 1 }, { refetchInterval: pollMs }).data?.count;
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
  const counts: Record<Severity, number | undefined> = {
    CRITICAL: useSeverityCount('CRITICAL', pollMs),
    HIGH: useSeverityCount('HIGH', pollMs),
    MEDIUM: useSeverityCount('MEDIUM', pollMs),
    LOW: useSeverityCount('LOW', pollMs),
  };
  return (
    <StatStrip
      aria-label="Severity"
      items={ORDER.map((s) => {
        const Icon = ICON[s];
        const count = counts[s];
        const label = SEV_META[s].label;
        return {
          id: s,
          label,
          value: count ?? '-',
          hint: count === undefined ? 'Loading' : count === 1 ? '1 case' : `${count} cases`,
          icon: <Icon />,
          tone: TONE[s],
          pressed: severity === s,
          ariaLabel: label,
          onClick: () => onSeverity(severity === s ? undefined : s),
        };
      })}
    />
  );
}
