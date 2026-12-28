import { useState, type ReactNode } from 'react';
import { Textarea } from '@/components/ui/Field';
import { CircleCheck, CircleX, MessageSquareWarning, TriangleAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { useDecision } from '@/api/approvals';
import type { ApprovalDecision, Recommendation, RiskCaseDetail } from '@/api/types';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Money,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { openOptions } from '@/features/recommendations/format';
import { OPTION_LABEL, unsupportedReason } from './format';

export const ROLE_HINT = 'Only procurement managers can approve';
/** Backend DecisionRequestSerializer: longer comments get a 400. */
const COMMENT_LIMIT = 2000;

export interface DecisionFormProps {
  riskCase: RiskCaseDetail;
  canDecide: boolean;
  actor: string;
  onNotice: (message: string, tone: 'success' | 'error') => void;
}

const SUCCESS_MESSAGE: Record<ApprovalDecision, string> = {
  APPROVE: 'Approved. Execution started.',
  REJECT: 'Recommendation rejected.',
  REQUEST_CHANGES: 'Changes requested.',
};

const CONFIRM: Record<ApprovalDecision, { title: string; button: string; blurb: string }> = {
  APPROVE: {
    title: 'Approve this recommendation?',
    button: 'Confirm approval',
    blurb: 'The change will be written to the ERP and recorded in the audit trail.',
  },
  REJECT: {
    title: 'Reject this recommendation?',
    button: 'Confirm rejection',
    blurb: 'No ERP change will be made. Your comment is recorded in the audit trail.',
  },
  REQUEST_CHANGES: {
    title: 'Request changes?',
    button: 'Confirm request for changes',
    blurb: 'The case goes back for a revised recommendation. Your comment is sent with it.',
  },
};

/** Disabled buttons never fire hover, so the tooltip hangs off a focusable wrapper. */
function Gated({ reason, children }: { reason: string | null; children: ReactNode }) {
  if (!reason) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-flex rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason}</TooltipContent>
    </Tooltip>
  );
}

export function DecisionForm({ riskCase, canDecide, actor, onNotice }: DecisionFormProps) {
  const recs = openOptions(riskCase.recommendations);
  // Preselect the best option a manager can act on: approvable, else one that can still be rejected or sent back.
  const preferred = recs.find((r) => !unsupportedReason(r)) ?? recs.find((r) => !r.unsupported) ?? recs[0];
  const [selectedId, setSelectedId] = useState(preferred?.id ?? '');
  const [comments, setComments] = useState('');
  const [commentError, setCommentError] = useState('');
  const [serverError, setServerError] = useState('');
  // Holds the option as it was when the dialog opened, so a refetch cannot swap it under the approver.
  const [confirming, setConfirming] = useState<{ decision: ApprovalDecision; rec: Recommendation } | null>(null);
  const decision = useDecision();

  // A rejected option leaves the list while the form stays open: fall back to the next one.
  const selected = recs.find((r) => r.id === selectedId) ?? preferred;
  const nothing = 'No recommendation to decide on.';
  const approveBlock = selected ? unsupportedReason(selected) : nothing;
  // The backend takes no decision at all on an unsupported option; a missing estimate only stops Approve.
  const otherBlock = !selected ? nothing : selected.unsupported ? approveBlock : null;
  const approveReason = !canDecide ? ROLE_HINT : approveBlock;
  const otherReason = !canDecide ? ROLE_HINT : otherBlock;

  if (recs.length === 0) {
    return (
      <p className="text-sm text-muted">
        {riskCase.no_viable_option_reason ?? 'No recommendations are available for this case yet.'}
      </p>
    );
  }

  /** Step 1: validate, then ask for confirmation. */
  const request = (d: ApprovalDecision) => {
    if (!selected) return;
    if (d !== 'APPROVE' && !comments.trim()) {
      setCommentError('A comment is required to reject or request changes.');
      return;
    }
    if (comments.trim().length > COMMENT_LIMIT) {
      setCommentError(`A comment can be at most ${COMMENT_LIMIT} characters.`);
      return;
    }
    setCommentError('');
    setServerError('');
    setConfirming({ decision: d, rec: selected });
  };

  /** Step 2: confirmed in the dialog. */
  const submit = ({ decision: d, rec }: { decision: ApprovalDecision; rec: Recommendation }) => {
    decision.mutate(
      { caseId: riskCase.id, recommendationId: rec.id, decision: d, comments: comments.trim(), actor },
      {
        onSuccess: () => {
          setConfirming(null);
          setComments('');
          onNotice(SUCCESS_MESSAGE[d], 'success');
        },
        onError: (e) => {
          const msg = e instanceof ApiError ? e.message : 'Could not record the decision.';
          setConfirming(null);
          setServerError(msg);
          onNotice(msg, 'error');
        },
      },
    );
  };

  const approveDescribedBy = approveReason ? 'decision-reason' : undefined;
  const otherDescribedBy = otherReason ? 'decision-reason' : undefined;

  return (
    <div className="space-y-4">
      {!canDecide && (
        <p id="decision-reason" className="rounded-md bg-surface-2 px-3 py-2 text-sm text-muted">
          <span>{ROLE_HINT}</span>. You can read the options.
        </p>
      )}
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">Recommended options</legend>
        {recs.map((r) => {
          const why = unsupportedReason(r);
          return (
            <label
              key={r.id}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md border border-border p-3 text-sm transition hover:bg-surface-2/60',
                'has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:checked]:ring-1 has-[:checked]:ring-primary/40',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
              )}
            >
              <input
                type="radio"
                name="option"
                value={r.id}
                checked={selected?.id === r.id}
                onChange={() => setSelectedId(r.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-input"
              >
                {selected?.id === r.id && <span className="h-2 w-2 rounded-full bg-primary" />}
              </span>
              <span className="space-y-0.5">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  #{r.rank} {OPTION_LABEL[r.option_type]} <span className="font-mono text-xs text-muted">{r.id}</span>
                  {why && <Badge tone="warning">Not approvable</Badge>}
                </span>
                <span className="flex flex-wrap gap-x-4 text-muted">
                  <span>{r.proposed_action.po_id || 'No action details'}</span>
                  <span>
                    Lead time{' '}
                    {r.estimated_lead_time_days === null
                      ? 'not available'
                      : `${r.estimated_lead_time_days} day${r.estimated_lead_time_days === 1 ? '' : 's'}`}
                  </span>
                  <span>
                    Cost delta <Money value={r.estimated_cost_delta} />
                  </span>
                </span>
                {r.trade_offs[0] && <span className="block text-muted">Trade-off: {r.trade_offs[0]}</span>}
                {r.data_gaps.length > 0 && (
                  <span className="flex items-start gap-1.5">
                    <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    Data gaps: {r.data_gaps.join('; ')}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>

      <div className="space-y-1">
        <label htmlFor="decision-comment" className="block text-sm font-medium">
          Comment
        </label>
        <Textarea
          id="decision-comment"
          rows={3}
          value={comments}
          onChange={(e) => {
            setComments(e.target.value);
            if (commentError) setCommentError('');
          }}
          disabled={!canDecide}
          invalid={!!commentError}
          className="disabled:cursor-not-allowed disabled:bg-surface-2/60 disabled:opacity-100"
          aria-describedby={commentError ? 'decision-comment-error' : undefined}
          placeholder="Required to reject or request changes"
        />
        {commentError && (
          <p id="decision-comment-error" role="alert" className="text-xs font-medium text-danger">
            {commentError}
          </p>
        )}
      </div>

      {canDecide && approveReason && (
        <p id="decision-reason" className="flex items-start gap-2 text-sm">
          <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            {approveReason}
            {!otherReason && ' You can still reject it or request changes.'}
          </span>
        </p>
      )}
      {serverError && (
        <p role="alert" className="text-sm font-medium text-danger">
          {serverError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Gated reason={approveReason}>
          <Button disabled={!!approveReason} aria-describedby={approveDescribedBy} onClick={() => request('APPROVE')}>
            <CircleCheck aria-hidden="true" className="h-4 w-4" />
            Approve
          </Button>
        </Gated>
        <Gated reason={otherReason}>
          <Button
            variant="secondary"
            disabled={!!otherReason}
            aria-describedby={otherDescribedBy}
            onClick={() => request('REQUEST_CHANGES')}
          >
            <MessageSquareWarning aria-hidden="true" className="h-4 w-4" />
            Request changes
          </Button>
        </Gated>
        <Gated reason={otherReason}>
          <Button variant="danger-outline" disabled={!!otherReason} aria-describedby={otherDescribedBy} onClick={() => request('REJECT')}>
            <CircleX aria-hidden="true" className="h-4 w-4" />
            Reject
          </Button>
        </Gated>
      </div>

      <Dialog open={confirming !== null} onOpenChange={(o) => !o && !decision.isPending && setConfirming(null)}>
        {confirming && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{CONFIRM[confirming.decision].title}</DialogTitle>
              <DialogDescription>{CONFIRM[confirming.decision].blurb}</DialogDescription>
            </DialogHeader>
            <dl className="space-y-2 rounded-xl bg-surface-2/60 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Case</dt>
                <dd className="font-mono">{riskCase.id}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Option</dt>
                <dd className="text-right font-medium">
                  #{confirming.rec.rank} {OPTION_LABEL[confirming.rec.option_type]}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Purchase order</dt>
                <dd className="font-mono">{confirming.rec.proposed_action.po_id || 'No action details'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Lead time</dt>
                <dd className="tabular-nums">
                  {confirming.rec.estimated_lead_time_days === null ? 'Not available' : `${confirming.rec.estimated_lead_time_days} days`}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Cost delta</dt>
                <dd>
                  <Money value={confirming.rec.estimated_cost_delta} />
                </dd>
              </div>
              {confirming.rec.data_gaps.length > 0 && (
                <div>
                  <dt className="text-muted">Data gaps</dt>
                  <dd className="mt-0.5">
                    <ul className="list-disc pl-5">
                      {confirming.rec.data_gaps.map((gap) => (
                        <li key={gap}>{gap}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-muted">Comment</dt>
                <dd className="mt-0.5 max-h-40 overflow-y-auto break-words">{comments.trim() || 'No comment'}</dd>
              </div>
            </dl>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setConfirming(null)} disabled={decision.isPending}>
                Cancel
              </Button>
              <Button
                variant={confirming.decision === 'REJECT' ? 'danger' : 'primary'}
                loading={decision.isPending}
                onClick={() => submit(confirming)}
              >
                {CONFIRM[confirming.decision].button}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
