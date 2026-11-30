import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  size?: BadgeSize;
}

// Soft tint + darker text + thin inset ring. Light: -50 bg / -700 text (AA >= 4.5:1).
// Dark: translucent -500/10 bg / -300 text (AA on the dark surface).
// eslint-disable-next-line react-refresh/only-export-components -- cva helper shared by other kit components
export const badgeVariants = cva(
  'inline-flex items-center whitespace-nowrap rounded-full font-medium leading-none ring-1 ring-inset [&_svg]:shrink-0',
  {
    variants: {
      tone: {
        neutral: 'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-400/10 dark:text-slate-300 dark:ring-slate-400/30',
        primary: 'bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-400/30',
        success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/30',
        warning: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/30',
        danger: 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-400/30',
        info: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-400/30',
      },
      size: {
        sm: 'h-5 gap-1 px-2 text-[11px] [&_svg]:h-3 [&_svg]:w-3',
        md: 'h-6 gap-1.5 px-2.5 text-xs [&_svg]:h-3.5 [&_svg]:w-3.5',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
);

export type BadgeVariantProps = VariantProps<typeof badgeVariants>;

export function Badge({ tone = 'neutral', size = 'md', className, ...rest }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone, size }), className)} {...rest} />;
}
