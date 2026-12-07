import type { ReactNode } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';

export interface WidgetProps {
  title: string;
  description?: string;
  /** Action slot shown top-right of the header (chips, small buttons). */
  legend?: ReactNode;
  /** Optional footer (usually a "view all" link) separated from the body by a divider. */
  footer?: ReactNode;
  className?: string;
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

/**
 * Overview card with one anatomy: header (title, subtitle, action slot), body, optional footer.
 * Grid items stretch by default, so the card fills its cell and the body grows, so cards in a row always align
 * and never leave an empty strip at the bottom; the content is centred in the spare space.
 */
export function Widget({
  title,
  description,
  legend,
  footer,
  className,
  isPending,
  isError,
  onRetry,
  empty,
  skeleton = 'h-48',
  skeletonTestId = 'widget-skeleton',
  children,
}: WidgetProps) {
  return (
    <section
      data-widget
      className={cn(
        'flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card/80 shadow-sm backdrop-blur transition hover:shadow-md',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-border/50 px-5 py-3.5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description && <p className="text-xs text-muted">{description}</p>}
        </div>
        {legend}
      </header>
      <div className="flex min-h-0 flex-1 flex-col justify-center p-5">
        {isPending ? (
          <div data-testid={skeletonTestId} aria-busy="true">
            <Skeleton className={`${skeleton} w-full rounded-xl`} />
          </div>
        ) : isError ? (
          <div role="alert" className="flex flex-col items-center gap-2 py-8 text-center">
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
          <EmptyState title={empty.title} description={empty.description} icon={empty.icon} className="py-8" />
        ) : (
          children
        )}
      </div>
      {footer && <footer className="border-t border-border/50 px-5 py-2.5 text-xs">{footer}</footer>}
    </section>
  );
}
