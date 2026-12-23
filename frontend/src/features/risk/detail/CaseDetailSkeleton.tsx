import { Skeleton } from '@/components/ui';

export function CaseDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading risk case" aria-busy="true" className="space-y-5">
      <div className="space-y-3 rounded-lg border border-border bg-card p-5 lg:px-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-4 w-96 max-w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="space-y-5">
          <Skeleton className="h-96 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
        <div className="space-y-5">
          <Skeleton className="h-48 rounded-lg" />
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
