import { CircleAlert, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react';
import type { RiskLevel } from '@/api/types';
import { StatStrip } from '@/components/patterns/StatStrip';

const LEVELS = [
  { value: 'CRITICAL', label: 'Critical', icon: <OctagonAlert className="text-danger" /> },
  { value: 'HIGH', label: 'High', icon: <TriangleAlert className="text-high" /> },
  { value: 'MEDIUM', label: 'Medium', icon: <CircleAlert className="text-warning" /> },
  { value: 'LOW', label: 'Low', icon: <CircleCheck className="text-success" /> },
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
        icon: l.icon,
        value: counts ? counts[l.value] : '–',
        pressed: active === l.value,
        onClick: () => onSelect(active === l.value ? undefined : l.value),
      }))}
    />
  );
}
