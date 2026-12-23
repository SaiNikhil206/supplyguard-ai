import type { Severity } from '@/api/types';
import { SeverityIcon } from '@/components/ui/SeverityBadge';
import { humanize } from '@/lib/overviewStats';
import { cn } from '@/lib/utils';

const TILE: Record<Severity, string> = {
  CRITICAL: 'bg-danger-soft',
  HIGH: 'bg-high-soft',
  MEDIUM: 'bg-warning-soft',
  LOW: 'bg-success-soft',
};

/** Severity as an icon tile. Hidden from screen readers: the caller says the severity in text. */
export function SeverityTile({ severity }: { severity: Severity }) {
  return (
    <span aria-hidden="true" title={`${humanize(severity)} severity`} className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md', TILE[severity])}>
      <SeverityIcon severity={severity} className="h-[18px] w-[18px]" />
    </span>
  );
}
