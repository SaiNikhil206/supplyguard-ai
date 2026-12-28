import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, SearchX, Workflow } from 'lucide-react';
import { SavedViews } from '@/features/savedViews/SavedViews';
import { useAuth } from '@/auth/AuthProvider';
import { ListCard } from '@/components/patterns/ListCard';
import { Button, EmptyState, ErrorState, Input, Select, Skeleton } from '@/components/ui';
import { PipelineBoard } from './PipelineBoard';
import { useLifecycleSuppliers, useStageRequests } from './api';
import { RequestStageDialog } from './RequestStageDialog';
import { canRequestStage, filterSuppliers, groupByStage } from './logic';
import type { LifecycleSupplier } from './types';

export function PipelineTab() {
  const q = useLifecycleSuppliers();
  const { me } = useAuth();
  const canRequest = canRequestStage(me?.role);
  const requests = useStageRequests();
  const pendingIds = useMemo(() => new Set((requests.data ?? []).filter((r) => r.status === 'PENDING').map((r) => r.supplier_id)), [requests.data]);
  const [target, setTarget] = useState<LifecycleSupplier | null>(null);
  // Radix has no trigger here, so we put focus back ourselves: the button on cancel, the card after a request is sent.
  const focusBack = useRef<HTMLElement | null>(null);
  const openFor = (s: LifecycleSupplier) => (e: MouseEvent<HTMLButtonElement>) => {
    focusBack.current = e.currentTarget;
    setTarget(s);
  };
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  const categories = useMemo(() => [...new Set((q.data ?? []).map((s) => s.category))].sort(), [q.data]);
  const columns = useMemo(() => groupByStage(filterSuppliers(q.data ?? [], search, category)), [q.data, search, category]);

  if (q.isPending)
    return (
      <div className="flex gap-3 overflow-hidden rounded-lg border border-border bg-card p-5 shadow-soft" aria-busy="true">
        <span className="sr-only">Loading the pipeline</span>
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-48 w-40 shrink-0 min-[1440px]:w-auto min-[1440px]:flex-1" />
        ))}
      </div>
    );
  if (q.isError) return <ErrorState message="Could not load the supplier pipeline." onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyState icon={<Workflow />} title="No suppliers in the pipeline yet" description="Suppliers appear here as soon as they are added." action={<Button asChild variant="secondary" size="sm"><Link to="/suppliers">View suppliers</Link></Button>} />;

  const filtered = !!(search || category);
  const clearFilters = () => {
    setSearch('');
    setCategory('');
  };
  const none = filterSuppliers(q.data, search, category).length === 0;

  return (
    <>
      <ListCard
        onClearFilters={filtered ? clearFilters : undefined}
        filters={
          <>
            <div className="relative w-full sm:w-72">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input aria-label="Search suppliers" placeholder="Search supplier or owner" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select aria-label="Category" className="w-full sm:w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <SavedViews
              screen="LIFECYCLE"
              filters={{ search, category }}
              onApply={(view) => {
                setSearch(view.search ?? '');
                setCategory(view.category ?? '');
              }}
            />
          </>
        }
      >
        {none ? (
          <EmptyState icon={<SearchX />} title="No suppliers match these filters" description="Try a different search or clear the filters." action={<Button variant="secondary" size="sm" onClick={clearFilters}>Show all suppliers</Button>} />
        ) : (
          <PipelineBoard columns={columns} pendingIds={pendingIds} canRequest={canRequest} onRequest={openFor} />
        )}
      </ListCard>
      <RequestStageDialog
        supplier={target}
        onClose={(sent) => {
          if (sent && target) focusBack.current = document.getElementById(`sup-card-${target.id}`);
          setTarget(null);
        }}
        onRestoreFocus={() => focusBack.current?.focus()}
      />
    </>
  );
}
