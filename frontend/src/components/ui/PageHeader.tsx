import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  /** Small section label above the title (sentence case, brand colour). */
  eyebrow?: string;
  title: string;
  /** One-line context under the title. */
  description?: ReactNode;
  /** Right-aligned actions (buttons, menus). */
  actions?: ReactNode;
  /** Row under the description for counts, status and a last-updated time. */
  meta?: ReactNode;
  /** Anything that belongs to the header block (stat tiles, tabs). */
  children?: ReactNode;
  className?: string;
}

/** Shared page header: eyebrow, title, context line, meta row, actions slot. */
export function PageHeader({ eyebrow, title, description, actions, meta, children, className }: PageHeaderProps) {
  return (
    <header data-tour="page-header" className={cn('space-y-4 border-b border-border/70 pb-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-3xl">
          {eyebrow && <p className="text-xs font-semibold tracking-wide text-primary">{eyebrow}</p>}
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          {description && <div className="mt-1.5 text-sm text-muted">{description}</div>}
          {meta && (
            <div
              data-testid="page-header-meta"
              className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted [&_strong]:font-semibold [&_strong]:text-foreground"
            >
              {meta}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
