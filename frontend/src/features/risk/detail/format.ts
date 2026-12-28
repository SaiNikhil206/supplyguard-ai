import type { RiskCaseState } from '@/api/types';
import { plainText } from '@/lib/caseText';

export { eventTypeLabel } from '@/lib/caseText';

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });
}

export function formatDuration(hours: number | null): string {
  if (hours === null) return 'Not provided';
  if (hours >= 48 && hours % 24 === 0) return `${hours / 24} days`;
  return `${hours} hours`;
}

const ACTION_LABELS: Record<string, string> = {
  'event.received': 'Event received',
  'event.duplicate': 'Duplicate event ignored',
  'event.flagged_data_correction': 'Flagged for data correction',
  'event.publish_failed': 'Event publish failed',
  'risk_case.created': 'Case created',
  'risk_case.status_changed': 'Status changed',
  'analysis.recorded': 'AI analysis recorded',
  'analysis.invalid': 'AI analysis failed validation',
  'analysis.rejected': 'AI analysis rejected',
  'analysis.request_failed': 'AI analysis request failed',
  'analysis.request_stubbed': 'AI analysis requested',
  'recommendation.decided': 'Decision recorded',
  'execution.dispatch_stubbed': 'Execution dispatched',
  'what_if.run': 'What-if run',
};

/** Audit action (`risk_case.status_changed`) -> readable label; unknown names are humanised. */
export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._]/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** CONTRACTS section 7 happy path. */
export const STATE_PATH: RiskCaseState[] = [
  'RECEIVED',
  'ANALYZING',
  'RECOMMENDATION_READY',
  'PENDING_APPROVAL',
  'APPROVED',
  'EXECUTING',
  'RECOVERED',
  'CLOSED',
];

export const STATE_LABELS: Record<RiskCaseState, string> = {
  RECEIVED: 'Received',
  ANALYZING: 'Analyzing',
  RECOMMENDATION_READY: 'Recommendation ready',
  PENDING_APPROVAL: 'Pending approval',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXECUTING: 'Executing',
  EXECUTION_FAILED: 'Execution failed',
  RECOVERED: 'Recovered',
  CLOSED: 'Closed',
};

/** Steps shown in the stepper: happy path, with the danger branch swapped in at its position. */
export function stepperSteps(status: RiskCaseState): RiskCaseState[] {
  if (status === 'REJECTED') return [...STATE_PATH.slice(0, 4), 'REJECTED'];
  if (status === 'EXECUTION_FAILED') return [...STATE_PATH.slice(0, 6), 'EXECUTION_FAILED'];
  return STATE_PATH;
}

/** Date and time without the year, for the narrow places under the stage rail. */
export function formatShortDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
}

/** The line under a timeline entry: state changes in words, other backend text without code words. */
export function timelineDetail(detail: string): string {
  if (detail.startsWith('decision: ')) return `Decision: ${plainText(detail.slice(10)).toLowerCase().replace(/_/g, ' ')}`;
  // The backend writes "FROM -> TO", with "(reason)" after it when there is one.
  const change = /^([A-Z_]+) -> ([A-Z_]+)(?: \((.*)\))?$/.exec(detail);
  const from = change && STATE_LABELS[change[1] as RiskCaseState];
  const to = change && STATE_LABELS[change[2] as RiskCaseState];
  if (from && to) return `From ${from.toLowerCase()} to ${to.toLowerCase()}${change[3] ? ` (${plainText(change[3])})` : ''}`;
  return plainText(detail);
}

export const actorName = (actor: string): string => (actor === 'SYSTEM' ? 'System' : actor);
