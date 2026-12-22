import type { ReactNode } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, EmptyState } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';

export interface WidgetProps {
  title: string;
  description?: string;
  /** One link or control on the right of the header. */
  action?: ReactNode;
  /** Summary strip under the body, shown with the content only. */
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  isPending: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** When set (and not loading / failed) shows an empty state instead of the children. */
  empty?: { title: string; description?: string; icon?: ReactNode } | null;
  /** Tailwind height class for the loading skeleton. */
  skeleton?: string;
  skeletonTestId?: string;
  children: ReactNode;
}

/** The header text link of an overview card. */
export function WidgetLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="-my-1 shrink-0 rounded-sm py-1 text-13 font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:inline-flex coarse:min-h-11 coarse:items-center"
    >
      {children}
    </Link>
  );
}

/**
 * Overview card: header (title, one line, action), body that takes the spare height so cards in a row
 * align, optional footer. Each card handles its own loading, error and empty state.
 */
export function Widget({
  title,
  description,
  action,
  footer,
  className,
  bodyClassName,
  isPending,
  isError,
  onRetry,
  empty,
  skeleton = 'h-48',
  skeletonTestId = 'widget-skeleton',
  children,
}: WidgetProps) {
  const ready = !isPending && !isError && !empty;
  return (
    <section data-widget className={cn('flex min-w-0 flex-col rounded-lg border border-border bg-card shadow-soft', className)}>
      <header className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          {description && <p className="text-13 text-muted">{description}</p>}
        </div>
        {action}
      </header>
      <div className={cn('flex min-h-0 flex-1 flex-col px-5 pb-5 pt-4', ready && bodyClassName)}>
        {isPending ? (
          <div data-testid={skeletonTestId} aria-busy="true" className="flex flex-1 flex-col">
            <Skeleton className={cn('w-full flex-1 rounded-md', skeleton)} />
          </div>
        ) : isError ? (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center">
            <CircleAlert aria-hidden="true" className="h-6 w-6 text-danger" />
            <p className="text-sm font-medium">Could not load {title.toLowerCase()}</p>
            {onRetry && (
              <Button variant="secondary" size="sm" onClick={onRetry}>
                <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
                Retry
              </Button>
            )}
          </div>
        ) : empty ? (
          <EmptyState title={empty.title} description={empty.description} icon={empty.icon} className="flex-1 justify-center py-6" />
        ) : (
          children
        )}
      </div>
      {ready && footer && <footer className="rounded-b-lg border-t border-border bg-surface-2/50 px-5 py-3">{footer}</footer>}
    </section>
  );
}
