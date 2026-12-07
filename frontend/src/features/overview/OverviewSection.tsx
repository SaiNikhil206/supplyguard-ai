import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Titled group of overview cards: a heading with a one-line context, then the card grid. */
export function OverviewSection({
  title,
  description,
  gridClass,
  children,
}: {
  title: string;
  description: string;
  gridClass: string;
  children: ReactNode;
}) {
  const id = `ov-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={id} className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-border/50 pb-2">
        <h2 id={id} className="text-base font-semibold tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-muted">{description}</p>
      </div>
      <div className={cn('grid grid-cols-1 gap-4', gridClass)}>{children}</div>
    </section>
  );
}
