import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
}

// Status tones use the -soft / -line / text tokens (all pairs >= 4.5:1 in both themes).
// eslint-disable-next-line react-refresh/only-export-components -- cva helper shared by other kit components
export const badgeVariants = cva(
  'inline-flex items-center whitespace-nowrap rounded-full border font-medium leading-none [&_svg]:shrink-0',
  {
    variants: {
      tone: {
        neutral: 'border-border bg-surface-2 text-muted',
        primary: 'border-transparent bg-accent text-accent-foreground',
        success: 'border-success-line bg-success-soft text-success',
        warning: 'border-warning-line bg-warning-soft text-warning',
        danger: 'border-danger-line bg-danger-soft text-danger',
        info: 'border-info-line bg-info-soft text-info',
      },
      size: {
        sm: 'h-5 gap-1 px-2 text-xs [&_svg]:h-3 [&_svg]:w-3',
        md: 'h-6 gap-1 px-2 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
);

export type BadgeVariantProps = VariantProps<typeof badgeVariants>;

export function Badge({ tone = 'neutral', size = 'md', className, ...rest }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...rest} />;
}
