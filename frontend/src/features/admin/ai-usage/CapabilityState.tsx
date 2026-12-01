import { useState, type ReactNode } from 'react';
import { CheckCircle2, OctagonX, Pause, Play } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { ChartCard } from '@/components/patterns';
import {
  Alert,
  AlertTitle,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Progress,
  Skeleton,
  toast,
} from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import type { CapabilityRunState, CapabilityState as CapState, FiredLimit } from './api';
import { fmtInr, fmtInt, fmtPct } from './format';
import { useCapabilityStates, useChangeCapabilityState } from './hooks';
import { CAP_LABEL } from './limits';

const META: Record<CapabilityRunState, { label: string; tone: 'success' | 'warning' | 'danger' }> = {
  active: { label: 'Active', tone: 'success' },
  paused: { label: 'Paused', tone: 'warning' },
  blocked: { label: 'Blocked', tone: 'danger' },
};

export function CapabilityStateBadge({ state }: { state: CapabilityRunState }) {
  const m = META[state];
  return (
    <Badge tone={m.tone} data-testid={`state-badge-${state}`}>
      {m.label}
    </Badge>
  );
}

const fmtLimitValue = (limit: FiredLimit, n: number) => (limit === 'monthly_cost_cap_inr' ? fmtInr(n) : `${fmtInt(n)} tokens`);

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'unknown error');

function BlockedBanner({ cap, action }: { cap: CapState; action: ReactNode }) {
  const r = cap.blocked_reason;
  return (
    <Alert variant="destructive" data-testid={`blocked-banner-${cap.key}`} className="flex flex-wrap items-center justify-between gap-3">
      <OctagonX />
      <div>
        <AlertTitle>{cap.name}: Limit exceeded - capability stopped</AlertTitle>
        <p>
          {r
            ? `${CAP_LABEL[r.limit]} fired: ${fmtLimitValue(r.limit, r.value)} used against a cap of ${fmtLimitValue(r.limit, r.cap)}, at ${formatDateTime(r.fired_at)}. `
            : ''}
          It stays stopped until an admin approves.
        </p>
      </div>
      {action}
    </Alert>
  );
}

function ResumeDialog({ cap, open, onOpenChange }: { cap: CapState; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [comment, setComment] = useState('');
  const change = useChangeCapabilityState();
  const submit = () =>
    change.mutate(
      { key: cap.key, action: 'resume', comment: comment.trim() || undefined },
      {
        onSuccess: () => {
          toast.success(`${cap.name} resumed`);
          setComment('');
          onOpenChange(false);
        },
        onError: (e) => toast.error(`Could not resume ${cap.name}: ${errMsg(e)}`),
      },
    );
  return (
    <Dialog open={open} onOpenChange={(o) => !change.isPending && onOpenChange(o)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Approve and resume {cap.name}?</DialogTitle>
          <DialogDescription>
            This clears the block and lets the capability run again. Check the limit that fired first; it may stop again if usage is still over the cap.
          </DialogDescription>
        </DialogHeader>
        <label className="space-y-1 text-sm">
          <span className="font-medium">Comment (optional)</span>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={500}
            className="w-full rounded-md border border-input bg-card p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={change.isPending}>
            Cancel
          </Button>
          <Button onClick={submit} loading={change.isPending}>
            Confirm resume
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** ADMIN-only controls: Approve and resume (Blocked), Pause (Active), Resume (Paused). Renders nothing for other roles. */
function ControlButtons({ cap, isAdmin }: { cap: CapState; isAdmin: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const change = useChangeCapabilityState();
  if (!isAdmin) return null;
  const run = (action: 'pause' | 'resume') =>
    change.mutate(
      { key: cap.key, action },
      {
        onSuccess: () => toast.success(`${cap.name} ${action === 'pause' ? 'paused' : 'resumed'}`),
        onError: (e) => toast.error(`Could not ${action} ${cap.name}: ${errMsg(e)}`),
      },
    );
  if (cap.state === 'blocked') {
    return (
      <>
        <Button size="sm" onClick={() => setConfirm(true)}>
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          Approve and resume
        </Button>
        <ResumeDialog cap={cap} open={confirm} onOpenChange={setConfirm} />
      </>
    );
  }
  return cap.state === 'active' ? (
    <Button size="sm" variant="secondary" loading={change.isPending} onClick={() => run('pause')} aria-label={`Pause ${cap.name}`}>
      <Pause className="h-4 w-4" aria-hidden="true" />
      Pause
    </Button>
  ) : (
    <Button size="sm" variant="secondary" loading={change.isPending} onClick={() => run('resume')} aria-label={`Resume ${cap.name}`}>
      <Play className="h-4 w-4" aria-hidden="true" />
      Resume
    </Button>
  );
}

/** Status strip at the top of /admin/ai-usage: one card per capability, plus a banner per blocked capability. */
export function CapabilityStatusStrip() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('ADMIN');
  const q = useCapabilityStates();

  if (q.isLoading) {
    return (
      <div role="status" aria-busy="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <span className="sr-only">Loading capability status</span>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-2xl" />
        ))}
      </div>
    );
  }
  if (q.isError || !q.data) {
    return (
      <p role="status" className="text-sm text-muted">
        Capability status is not available.
      </p>
    );
  }
  const blocked = q.data.filter((c) => c.state === 'blocked');
  return (
    <div className="space-y-4" data-testid="capability-strip">
      {blocked.map((c) => (
        <BlockedBanner key={c.key} cap={c} action={<ControlButtons cap={c} isAdmin={isAdmin} />} />
      ))}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {q.data.map((c) => (
          <ChartCard key={c.key} title={c.name} description={c.last_run_at ? `Last run ${formatDateTime(c.last_run_at)}` : 'No runs yet'}>
            <div className="space-y-3" data-testid={`capability-card-${c.key}`}>
              <div className="flex items-center justify-between gap-2">
                <CapabilityStateBadge state={c.state} />
                <span className="text-xs tabular-nums text-muted">{fmtPct(c.cap_used_pct)} of cap</span>
              </div>
              <Progress value={Math.min(100, c.cap_used_pct)} aria-label={`${c.name} cap used`} />
              {c.state !== 'blocked' && isAdmin && (
                <div className="flex justify-end">
                  <ControlButtons cap={c} isAdmin={isAdmin} />
                </div>
              )}
            </div>
          </ChartCard>
        ))}
      </div>
    </div>
  );
}
