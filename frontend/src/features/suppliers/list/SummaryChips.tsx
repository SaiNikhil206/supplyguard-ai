import type { RiskLevel } from '@/api/types';
import { StatStrip } from '@/components/patterns/StatStrip';
import { SeverityIcon } from '@/components/ui';

const LEVELS = [
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
] as const;

/** Suppliers per risk level; each count doubles as a filter (click again to clear). */
export function SummaryChips({
  counts,
  loading,
  active,
  onSelect,
}: {
  counts: Record<RiskLevel, number> | undefined;
  loading?: boolean;
  active: RiskLevel | undefined;
  onSelect: (level: RiskLevel | undefined) => void;
}) {
  return (
    <StatStrip
      aria-label="Suppliers by risk level"
      loading={loading ? LEVELS.length : undefined}
      items={LEVELS.map((l) => ({
        id: l.value,
        label: l.label,
        icon: <SeverityIcon severity={l.value} />,
        value: counts ? counts[l.value] : '–',
        pressed: active === l.value,
        onClick: () => onSelect(active === l.value ? undefined : l.value),
      }))}
    />
  );
}
