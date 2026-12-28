import type { RiskCaseStatus } from '@/components/ui/StatusBadge';

export type CaseStageState = 'active' | 'waiting' | 'failed' | 'stopped' | 'done';
export type CaseStageIndex = 1 | 2 | 3 | 4 | 5;

/** The five stages a risk case goes through: detect, analyze, decide, execute, recover. */
export const CASE_STAGES = ['Detected', 'Analyzed', 'Decision', 'Execution', 'Recovered'] as const;

const MAP: Record<RiskCaseStatus, { stage: CaseStageIndex; state: CaseStageState }> = {
  RECEIVED: { stage: 1, state: 'active' },
  ANALYZING: { stage: 2, state: 'active' },
  RECOMMENDATION_READY: { stage: 3, state: 'active' },
  PENDING_APPROVAL: { stage: 3, state: 'waiting' },
  APPROVED: { stage: 4, state: 'active' },
  EXECUTING: { stage: 4, state: 'active' },
  RECOVERED: { stage: 5, state: 'done' },
  EXECUTION_FAILED: { stage: 4, state: 'failed' },
  REJECTED: { stage: 3, state: 'stopped' },
  CLOSED: { stage: 5, state: 'stopped' },
};

export function caseStage(status: RiskCaseStatus) {
  return MAP[status];
}
