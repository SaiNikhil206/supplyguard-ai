import { CircleAlert, CircleCheck, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Severity } from '@/api/types';
import { humanize } from '@/lib/overviewStats';
import { cn } from '@/lib/utils';

const TILE: Record<Severity, { icon: LucideIcon; tone: string }> = {
  CRITICAL: { icon: OctagonAlert, tone: 'bg-danger-soft text-danger' },
  HIGH: { icon: TriangleAlert, tone: 'bg-high-soft text-high' },
  MEDIUM: { icon: CircleAlert, tone: 'bg-warning-soft text-warning' },
  LOW: { icon: CircleCheck, tone: 'bg-success-soft text-success' },
};

/** Severity as an icon tile. Hidden from screen readers: the caller says the severity in text. */
export function SeverityTile({ severity }: { severity: Severity }) {
  const { icon: Icon, tone } = TILE[severity];
  return (
    <span aria-hidden="true" title={`${humanize(severity)} severity`} className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md', tone)}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}
