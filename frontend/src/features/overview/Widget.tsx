import type { ReactNode } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';
import { ChartCard } from '@/components/patterns';
import { Button, EmptyState } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';

export interface WidgetProps {
  title: string;
  description?: string;
  legend?: ReactNode;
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

/** ChartCard with the loading / error / empty states every overview widget shares. */
export function Widget({
  title,
  description,
  legend,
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
    <ChartCard title={title} description={description} legend={legend} className={className}>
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
    </ChartCard>
  );
}
