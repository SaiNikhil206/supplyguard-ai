import type { UseQueryResult } from '@tanstack/react-query';
import { useId, type ReactNode } from 'react';
import { ApiError } from '@/api/client';
import { Card, ErrorState, Skeleton } from '@/components/ui';

export const LINK =
  'inline-flex min-h-6 items-center rounded-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** One card of the Supplier 360 page: a named region with a heading. */
export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0">
      <Card className="h-full overflow-hidden">
        <div className="px-5 pb-3 pt-4">
          <h2 id={id} className="text-base font-semibold">
            {title}
          </h2>
          {description && <p className="text-13 text-muted">{description}</p>}
        </div>
        {children}
      </Card>
    </section>
  );
}

/** Loading and failure of one request. A failed request must never read as "no data". */
export function Loaded<T>({ query, what, children }: { query: UseQueryResult<T>; what: string; children: (data: T) => ReactNode }) {
  if (query.isPending)
    return (
      <div aria-busy="true" data-testid="section-loading" className="space-y-2 px-5 pb-5">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  if (query.isError)
    return (
      <ErrorState
        className="border-t border-border py-6"
        title={`Could not load ${what}`}
        message={query.error.message}
        correlationId={query.error instanceof ApiError ? (query.error.correlationId ?? undefined) : undefined}
        onRetry={() => void query.refetch()}
      />
    );
  return <>{children(query.data)}</>;
}

/** A plain sentence where a section has nothing to show. */
export const Nothing = ({ children }: { children: ReactNode }) => <p className="border-t border-border px-5 py-4 text-13 text-muted">{children}</p>;

/** Term and value rows. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-border border-t border-border px-5">
      {items.map(([term, value]) => (
        <div key={term} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
          <dt className="text-13 text-muted">{term}</dt>
          <dd className="min-w-0 text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
