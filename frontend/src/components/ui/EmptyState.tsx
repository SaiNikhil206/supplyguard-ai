import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Secondary, quieter action next to the primary one. */
  secondaryAction?: ReactNode;
  /** Tighter padding for use inside panels. */
  compact?: boolean;
  className?: string;
}

export function EmptyState({ icon, title, description, action, secondaryAction, compact = false, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 px-4 text-center', compact ? 'py-8' : 'py-12', className)}>
      <div
        aria-hidden="true"
        className="mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground ring-8 ring-accent/40 [&_svg]:h-6 [&_svg]:w-6"
      >
        {icon ?? <Inbox />}
      </div>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {(action || secondaryAction) && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
