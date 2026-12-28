import { Link } from 'react-router-dom';
import { useState } from 'react';
import { ArrowRight, CheckCheck } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import {
  Alert,
  AlertDescription,
  AlertTitle,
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
  Skeleton,
  toast,
} from '@/components/ui';
import { formatDate } from '@/features/risk/detail/format';
import { DocumentCheckList } from './DocumentCheckList';
import { FLOW_CELL, FLOW_GRID } from '@/features/admin/ui/flow';
import { useDecideStageRequest, useDocuments, useStageRequests } from './api';
import { canRequestStage, DOC_LABEL, documentCheck, failingDocuments, STAGE_LABEL } from './logic';
import type { DocumentStatus, DocumentType, StageRequest } from './types';

interface Refused {
  message: string;
  docs: { type: DocumentType; status: DocumentStatus; expires_on: string | null }[];
}

function DecideDialog({ request, decision, onClose }: { request: StageRequest | null; decision: 'approve' | 'reject'; onClose: () => void }) {
  const decide = useDecideStageRequest();
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const [refused, setRefused] = useState<Refused>();

  function close() {
    setComment('');
    setError(undefined);
    setRefused(undefined);
    onClose();
  }
  function confirm() {
    if (!request) return;
    if (decision === 'reject' && !comment.trim()) return setError('A comment is required to reject.');
    setError(undefined);
    decide.mutate(
      { id: request.id, decision, comment: comment.trim() },
      {
        onSuccess: () => {
          toast.success(decision === 'approve' ? 'Stage change approved.' : 'Request rejected.');
          close();
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 422 && Array.isArray(err.details.documents)) {
            setRefused({ message: err.message, docs: err.details.documents as Refused['docs'] });
          } else setError(err instanceof ApiError ? err.message : 'Could not record the decision.');
        },
      },
    );
  }

  const verb = decision === 'approve' ? 'Approve' : 'Reject';
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{verb} stage change?</DialogTitle>
          <DialogDescription>
            {request && `${request.supplier_name}: ${STAGE_LABEL[request.from_stage]} to ${STAGE_LABEL[request.to_stage]}. The decision is recorded in the audit trail.`}
          </DialogDescription>
        </DialogHeader>
        <Field label={decision === 'reject' ? 'Comment (required)' : 'Comment (optional)'} error={error}>
          <Input value={comment} onChange={(e) => setComment(e.target.value)} />
        </Field>
        {refused && (
          <Alert variant="destructive" data-testid="refused">
            <AlertTitle>Refused: {refused.message}</AlertTitle>
            <AlertDescription>
              <ul className="mt-1 list-disc pl-5">
                {refused.docs.map((d) => (
                  <li key={d.type}>
                    {DOC_LABEL[d.type]}: {d.status.toLowerCase()}
                    {d.expires_on ? ` (${formatDate(d.expires_on)})` : ''}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button variant={decision === 'reject' ? 'danger' : 'primary'} onClick={confirm} disabled={decide.isPending}>
            {decide.isPending ? 'Saving...' : `Confirm ${decision}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ApprovalsTab() {
  const { me } = useAuth();
  const q = useStageRequests();
  const docs = useDocuments();
  const [active, setActive] = useState<{ request: StageRequest; decision: 'approve' | 'reject' } | null>(null);

  if (!canRequestStage(me?.role)) return <EmptyState title="Approvals are for Admin and Procurement Manager" description="Your role can view the pipeline but not decide stage changes." action={<Button asChild variant="secondary" size="sm"><Link to="?tab=pipeline">Open the pipeline</Link></Button>} />;
  if (q.isPending) return <Skeleton className="h-48 w-full" aria-busy="true" />;
  if (q.isError) return <ErrorState message="Could not load stage requests." onRetry={() => void q.refetch()} />;

  const pending = q.data.filter((r) => r.status === 'PENDING');
  if (pending.length === 0) return <EmptyState icon={<CheckCheck />} title="No pending approvals" description="Stage requests waiting for a decision appear here." action={<Button asChild variant="secondary" size="sm"><Link to="?tab=pipeline">Open the pipeline</Link></Button>} />;

  return (
    <div className="space-y-4">
      <ul className={FLOW_GRID} aria-label="Pending stage requests">
        {pending.map((r) => {
          const items = documentCheck(docs.data ?? [], r.supplier_id);
          const failing = failingDocuments(items).length;
          const own = r.requested_by === me?.user.id;
          return (
            <li key={r.id} data-testid="stage-request" className={`${FLOW_CELL} space-y-3 rounded-lg border border-border bg-card p-4 shadow-soft`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{r.supplier_name}</h3>
                  <p className="inline-flex items-center gap-1 text-13 text-muted">
                    {STAGE_LABEL[r.from_stage]}
                    <ArrowRight aria-label="to" className="h-3 w-3" />
                    {STAGE_LABEL[r.to_stage]}
                  </p>
                  <p className="text-13 text-muted">
                    Requested by {r.requested_by_name} on {formatDate(r.requested_at)}
                  </p>
                  <p className="text-sm text-foreground">{r.reason}</p>
                </div>
                <Badge tone={failing ? 'danger' : 'success'}>{failing ? `${failing} document${failing === 1 ? '' : 's'} failing` : 'Documents valid'}</Badge>
              </div>
              <DocumentCheckList items={items} label={`Documents for ${r.supplier_name}`} />
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={own} onClick={() => setActive({ request: r, decision: 'approve' })} aria-label={`Approve ${r.supplier_name}`}>
                  Approve
                </Button>
                <Button size="sm" variant="danger-outline" disabled={own} onClick={() => setActive({ request: r, decision: 'reject' })} aria-label={`Reject ${r.supplier_name}`}>
                  Reject
                </Button>
                {own && <span className="text-13 text-muted">Another approver has to decide your own request.</span>}
              </div>
            </li>
          );
        })}
      </ul>
      <DecideDialog request={active?.request ?? null} decision={active?.decision ?? 'approve'} onClose={() => setActive(null)} />
    </div>
  );
}
