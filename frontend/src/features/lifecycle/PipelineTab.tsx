import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Clock, Search, User, Workflow } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Badge, Button, EmptyState, ErrorState, Input, Select, Skeleton, type BadgeTone } from '@/components/ui';
import { useLifecycleSuppliers, useStageRequests } from './api';
import { RequestStageDialog } from './RequestStageDialog';
import { canRequestStage, filterSuppliers, groupByStage, requestActionLabel, STAGE_LABEL } from './logic';
import { STAGES, type LifecycleStage, type LifecycleSupplier } from './types';

const STAGE_TONE: Record<LifecycleStage, BadgeTone> = {
  PROSPECT: 'neutral',
  ONBOARDING: 'info',
  QUALIFICATION: 'primary',
  ACTIVE: 'success',
  UNDER_REVIEW: 'warning',
  OFFBOARDING: 'danger',
  OFFBOARDED: 'neutral',
};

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

  if (q.isPending) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState message="Could not load the supplier pipeline." onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyState icon={<Workflow />} title="No suppliers in the pipeline yet" description="Suppliers appear here as soon as they are added." />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" />
          <Input aria-label="Search suppliers" placeholder="Search supplier or owner" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select aria-label="Category" className="w-48" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {STAGES.map((stage) => (
          <section key={stage} aria-label={`${STAGE_LABEL[stage]} stage`} className="w-64 shrink-0 rounded-2xl 2xl:w-auto 2xl:min-w-64 2xl:flex-1 border border-border/60 bg-surface-2/60 p-3">
            <header className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">{STAGE_LABEL[stage]}</h3>
              <Badge tone={STAGE_TONE[stage]} data-testid={`count-${stage}`}>
                {columns[stage].length}
              </Badge>
            </header>
            <ul className="space-y-2">
              {columns[stage].map((s) => (
                <li key={s.id} id={`sup-card-${s.id}`} tabIndex={-1} className="rounded-xl border border-border/60 bg-card p-3 shadow-soft">
                  <div className="text-sm font-medium text-foreground">{s.name}</div>
                  <div className="text-xs text-muted">
                    {s.category} · {s.country}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="h-3 w-3" />
                      {s.days_in_stage} d in stage
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User aria-hidden="true" className="h-3 w-3" />
                      {s.owner}
                    </span>
                  </div>
                  {pendingIds.has(s.id) ? (
                    <Badge tone="warning" size="sm" className="mt-2">
                      Pending approval
                    </Badge>
                  ) : (
                    canRequest &&
                    requestActionLabel(s.stage) && (
                      <Button size="sm" variant="secondary" className="mt-2 min-h-6" onClick={openFor(s)} aria-label={`${requestActionLabel(s.stage)}: ${s.name}`}>
                        {requestActionLabel(s.stage)}
                      </Button>
                    )
                  )}
                </li>
              ))}
              {columns[stage].length === 0 && <li className="px-1 py-4 text-center text-xs text-muted">No suppliers</li>}
            </ul>
          </section>
        ))}
      </div>
      <RequestStageDialog
        supplier={target}
        onClose={(sent) => {
          if (sent && target) focusBack.current = document.getElementById(`sup-card-${target.id}`);
          setTarget(null);
        }}
        onRestoreFocus={() => focusBack.current?.focus()}
      />
    </div>
  );
}
