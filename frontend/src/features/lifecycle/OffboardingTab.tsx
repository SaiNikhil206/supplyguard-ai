import { Link } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { LogOut } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Progress,
  Select,
  Skeleton,
  toast,
} from '@/components/ui';
import { formatDate } from '@/features/risk/detail/format';
import { cn } from '@/lib/utils';
import { FLOW_CELL, FLOW_GRID } from '@/features/admin/ui/flow';
import { useLifecycleSuppliers, useOffboardings, useSetChecklistItem, useStartOffboarding } from './api';
import { canManageOffboarding, checklistProgress } from './logic';
import type { Offboarding } from './types';

function StartDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const suppliers = useLifecycleSuppliers();
  const start = useStartOffboarding();
  const [supplierId, setSupplierId] = useState('');
  const [reason, setReason] = useState('');
  const [target, setTarget] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const eligible = (suppliers.data ?? []).filter((s) => s.stage !== 'OFFBOARDING' && s.stage !== 'OFFBOARDED');

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!supplierId) next.supplier = 'Choose a supplier.';
    if (!reason.trim()) next.reason = 'Give a reason.';
    if (!target) next.target = 'Pick a target date.';
    setErrors(next);
    if (Object.keys(next).length) return;
    start.mutate(
      { supplier_id: supplierId, reason: reason.trim(), target_date: target },
      {
        onSuccess: () => {
          toast.success('Offboarding started.');
          setSupplierId('');
          setReason('');
          setTarget('');
          onOpenChange(false);
        },
        onError: (err) => setErrors({ form: err instanceof ApiError ? err.message : 'Could not start the offboarding.' }),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start offboarding</DialogTitle>
          <DialogDescription>Begins the exit checklist for a supplier. This does not change the ERP by itself.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label="Supplier" error={errors.supplier}>
            <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Select a supplier</option>
              {eligible.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Reason" error={errors.reason}>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="Target date" error={errors.target}>
            <Input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          {errors.form && (
            <p role="alert" className="text-sm font-medium text-danger">
              {errors.form}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={start.isPending}>
              {start.isPending ? 'Starting...' : 'Start offboarding'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function OffboardingCard({ o, canEdit, className }: { o: Offboarding; canEdit: boolean; className?: string }) {
  const toggle = useSetChecklistItem();
  const { done, total, pct } = checklistProgress(o);
  return (
    <li className={cn(className, "space-y-3 rounded-lg border border-border bg-card p-4 shadow-soft")} data-testid="offboarding">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{o.supplier_name}</h3>
          <p className="text-13 text-muted">{o.reason}</p>
          <p className="text-13 text-muted">
            Started {formatDate(o.started_on)}, target {formatDate(o.target_date)}
          </p>
        </div>
        <Badge tone={o.status === 'COMPLETED' ? 'success' : 'warning'}>{o.status === 'COMPLETED' ? 'Completed' : 'In progress'}</Badge>
      </div>
      <div>
        <div className="mb-1 flex justify-between text-13 text-muted">
          <span>
            {done} of {total} steps
          </span>
          <span>{pct}%</span>
        </div>
        <Progress value={pct} aria-label={`${o.supplier_name} offboarding progress`} />
      </div>
      <ul className="space-y-1.5">
        {o.checklist.map((c) => (
          <li key={c.key}>
            <label className="flex min-h-6 items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                checked={c.done}
                disabled={!canEdit || toggle.isPending}
                onChange={(e) => toggle.mutate({ id: o.id, key: c.key, done: e.target.checked }, { onError: () => toast.error('Could not update the checklist.') })}
              />
              {c.label}
            </label>
          </li>
        ))}
      </ul>
    </li>
  );
}

export function OffboardingTab() {
  const { me } = useAuth();
  const canEdit = canManageOffboarding(me?.role);
  const q = useOffboardings();
  const [open, setOpen] = useState(false);

  if (q.isPending) return <Skeleton className="h-64 w-full" aria-busy="true" />;
  if (q.isError) return <ErrorState message="Could not load offboardings." onRetry={() => void q.refetch()} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{canEdit ? 'Start an exit and tick off each step.' : 'Read-only: only Admin and Procurement Manager can start or update offboardings.'}</p>
        {canEdit && (
          <Button onClick={() => setOpen(true)}>
            <LogOut aria-hidden="true" className="h-4 w-4" />
            Start offboarding
          </Button>
        )}
      </div>
      {q.data.length === 0 ? (
        <EmptyState icon={<LogOut />} title="No offboardings" description="Nobody is being offboarded right now." action={canEdit ? <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Start the first offboarding</Button> : <Button asChild variant="secondary" size="sm"><Link to="?tab=pipeline">Open the pipeline</Link></Button>} />
      ) : (
        <ul className={FLOW_GRID}>
          {q.data.map((o) => (
            <OffboardingCard key={o.id} o={o} canEdit={canEdit} className={FLOW_CELL} />
          ))}
        </ul>
      )}
      {canEdit && <StartDialog open={open} onOpenChange={setOpen} />}
    </div>
  );
}
