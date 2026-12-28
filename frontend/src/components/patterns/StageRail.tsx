import type { ReactNode } from 'react';
import { Check, Hourglass, Minus, X } from 'lucide-react';
import { STATUS_META, type RiskCaseStatus } from '@/components/ui/StatusBadge';
import { CASE_STAGES, caseStage, type CaseStageState } from '@/lib/caseStage';
import { cn } from '@/lib/utils';

export interface StageRailProps {
  status: RiskCaseStatus;
  /** `mini`: status label over five segments (tables, lists). `full`: five named nodes (case header). */
  variant?: 'mini' | 'full';
  /** mini only: replaces the status label. */
  label?: ReactNode;
  /** full only: time or note under each stage, in stage order. */
  times?: (ReactNode | undefined)[];
  className?: string;
}

const STAGES_BEFORE: Record<CaseStageState, string> = {
  active: 'bg-primary',
  waiting: 'bg-primary',
  done: 'bg-success-fill',
  failed: 'bg-primary/45',
  stopped: 'bg-border-strong',
};
const SEGMENT: Record<CaseStageState, string> = {
  active: 'bg-primary',
  waiting: 'bg-warning-fill',
  done: 'bg-success-fill',
  failed: 'bg-danger-fill',
  stopped: 'bg-muted',
};
const NODE: Record<CaseStageState, string> = {
  active: 'bg-primary text-primary-foreground ring-4 ring-primary/20',
  waiting: 'bg-warning-fill text-on-warning ring-4 ring-warning-fill/20',
  done: 'bg-success-fill text-primary-foreground',
  failed: 'bg-danger-fill text-on-danger ring-4 ring-danger-fill/20',
  stopped: 'bg-muted text-background',
};

export function StageRail({ status, variant = 'mini', label, times, className }: StageRailProps) {
  const { stage, state } = caseStage(status);

  if (variant === 'mini') {
    return (
      <span data-status={status} className={cn('inline-flex flex-col gap-1.5', className)}>
        <span className="whitespace-nowrap text-sm font-medium leading-none">{label ?? STATUS_META[status].label}</span>
        <span aria-hidden="true" className="flex gap-[3px]">
          {CASE_STAGES.map((name, i) => (
            <span key={name} className={cn('h-1 w-[1.125rem] rounded-full', i + 1 < stage ? STAGES_BEFORE[state] : i + 1 === stage ? SEGMENT[state] : 'bg-surface-3')} />
          ))}
        </span>
        <span className="sr-only">, stage {stage} of 5</span>
      </span>
    );
  }

  const fallback: Record<CaseStageState, string | undefined> = {
    active: 'In progress',
    waiting: 'Waiting for approval',
    failed: 'Failed',
    stopped: STATUS_META[status].label,
    done: undefined,
  };
  const Current = { active: undefined, waiting: Hourglass, done: Check, failed: X, stopped: Minus }[state];

  return (
    <ol aria-label="Case progress" data-status={status} className={cn('grid gap-y-4 sm:grid-cols-5', className)}>
      {CASE_STAGES.map((name, i) => {
        const n = i + 1;
        const past = n < stage;
        const current = n === stage;
        const note = times?.[i] ?? (current ? fallback[state] : n > stage ? 'Not started' : undefined);
        return (
          <li key={name} aria-current={current ? 'step' : undefined} className="relative flex gap-3 sm:block">
            <span className="flex items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  past ? 'bg-primary text-primary-foreground' : current ? NODE[state] : 'border border-border-strong bg-card text-muted',
                )}
              >
                {past ? <Check className="h-3.5 w-3.5" strokeWidth={2.6} /> : current && Current ? <Current className="h-3.5 w-3.5" strokeWidth={2.4} /> : n}
              </span>
              {n < 5 && (
                <>
                  <span aria-hidden="true" className={cn('absolute left-7 right-0 top-3.5 hidden h-0.5 -translate-y-1/2 sm:block', past ? 'bg-primary' : 'bg-surface-3')} />
                  <span aria-hidden="true" className={cn('absolute -bottom-4 left-[13px] top-7 w-0.5 sm:hidden', past ? 'bg-primary' : 'bg-surface-3')} />
                </>
              )}
            </span>
            <span className="min-w-0 sm:mt-2.5 sm:block sm:pr-3">
              <span className={cn('block font-medium', !past && !current && 'text-muted')}>
                {name}
                <span className="sr-only">{past ? ' (completed)' : current ? ' (current)' : ''}</span>
              </span>
              {note != null && <span className="block text-13 text-muted">{note}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
