import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: string;
  /** One-line context under the title. */
  description?: ReactNode;
  /** Right-aligned actions (buttons, menus). */
  actions?: ReactNode;
  /** Counts, status and a last-updated time; sits with the actions on wide screens. */
  meta?: ReactNode;
  /** Anything that belongs to the header block (stat tiles, tabs). */
  children?: ReactNode;
  className?: string;
}

/** The one page header: title, one-line description, live status and actions on the right. */
export function PageHeader({ title, description, actions, meta, children, className }: PageHeaderProps) {
  return (
    <header data-tour="page-header" className={cn('space-y-4', className)}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-[-0.022em] text-foreground">{title}</h1>
          {description && <div className="mt-1 max-w-[68ch] text-base text-muted">{description}</div>}
        </div>
        {(meta || actions) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {meta && (
              <div
                data-testid="page-header-meta"
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-13 text-muted [&_strong]:font-semibold [&_strong]:text-foreground"
              >
                {meta}
              </div>
            )}
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        )}
      </div>
      {children}
    </header>
  );
}
