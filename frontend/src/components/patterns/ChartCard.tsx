import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface ChartCardProps {
  title: string;
  description?: string;
  /** Legend chips or actions shown top-right. */
  legend?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function ChartCard({ title, description, legend, children, className }: ChartCardProps) {
  return (
    <section className={cn('rounded-lg border border-border bg-card p-5 shadow-soft', className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          {description && <p className="text-13 text-muted">{description}</p>}
        </div>
        {legend && <div className="flex flex-wrap items-center gap-2 text-13 text-muted">{legend}</div>}
      </div>
      {children}
    </section>
  );
}

/** Legend entry: a colour dot plus its text label. */
export function LegendChip({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
