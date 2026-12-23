import type { HTMLAttributes } from 'react';
import { CircleCheck, CircleAlert, TriangleAlert, OctagonAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BadgeSize } from './Badge';

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

const styles: Record<Severity, string> = {
  LOW: 'border-success-line bg-success-soft text-success',
  MEDIUM: 'border-warning-line bg-warning-soft text-warning',
  HIGH: 'border-high-line bg-high-soft text-high',
  CRITICAL: 'border-transparent bg-danger-fill text-on-danger',
};
const labels: Record<Severity, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };
const icons: Record<Severity, LucideIcon> = {
  LOW: CircleCheck,
  MEDIUM: CircleAlert,
  HIGH: TriangleAlert,
  CRITICAL: OctagonAlert,
};
const sizes: Record<BadgeSize, string> = {
  sm: 'h-5 gap-1 px-2 text-xs [&_svg]:h-3 [&_svg]:w-3',
  md: 'h-6 gap-1 px-2 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5',
};

const colours: Record<Severity, string> = {
  LOW: 'text-success',
  MEDIUM: 'text-warning',
  HIGH: 'text-high',
  CRITICAL: 'text-danger',
};

/** Severity as a 16 px icon in its colour. Decorative: the caller says the severity in text. */
export function SeverityIcon({ severity, className }: { severity: Severity; className?: string }) {
  const Icon = icons[severity];
  return <Icon aria-hidden="true" className={cn('h-4 w-4 shrink-0', colours[severity], className)} />;
}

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
        'inline-flex items-center whitespace-nowrap rounded-full border font-medium leading-none [&_svg]:shrink-0',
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
