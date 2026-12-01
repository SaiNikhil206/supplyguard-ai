import type { HTMLAttributes } from 'react';
import { CircleCheck, CircleAlert, TriangleAlert, OctagonAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BadgeSize } from './Badge';

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

const styles: Record<Severity, string> = {
  LOW: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/30',
  MEDIUM: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/30',
  HIGH: 'bg-orange-50 text-orange-800 ring-orange-600/25 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-400/30',
  CRITICAL: 'bg-red-600 text-white ring-red-700/40 dark:bg-red-500/20 dark:text-red-200 dark:ring-red-400/40',
};
const labels: Record<Severity, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };
const icons: Record<Severity, LucideIcon> = {
  LOW: CircleCheck,
  MEDIUM: CircleAlert,
  HIGH: TriangleAlert,
  CRITICAL: OctagonAlert,
};
const sizes: Record<BadgeSize, string> = {
  sm: 'h-5 gap-1 px-2 text-[11px] [&_svg]:h-3 [&_svg]:w-3',
  md: 'h-6 gap-1.5 px-2.5 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5',
};

export interface SeverityBadgeProps extends HTMLAttributes<HTMLSpanElement> {
  severity: Severity;
  size?: BadgeSize;
}

export function SeverityBadge({ severity, size = 'md', className, ...rest }: SeverityBadgeProps) {
  const Icon = icons[severity];
  return (
    <span
      data-severity={severity}
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full font-semibold leading-none ring-1 ring-inset [&_svg]:shrink-0',
        sizes[size],
        styles[severity],
        className,
      )}
      {...rest}
    >
      <Icon aria-hidden="true" />
      {labels[severity]}
    </span>
  );
}
