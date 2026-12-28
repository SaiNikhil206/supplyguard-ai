import { actionLabel, type AuditEvent } from '@/api/admin/audit';
import { STATE_LABELS } from '@/features/risk/detail/format';
import { plainText } from '@/lib/caseText';

/** Audit rows in the words a reader uses. The raw names stay in the opened row. */

const ACTIONS: Record<string, string> = {
  'event.received': 'Event received',
  'event.duplicate': 'Duplicate event ignored',
  'event.flagged_data_correction': 'Event flagged for data correction',
  'risk_case.created': 'Risk case created',
  'risk_case.status_changed': 'Risk case status changed',
  'analysis.recorded': 'AI analysis recorded',
  'analysis.invalid': 'AI analysis failed validation',
  'analysis.rejected': 'AI analysis rejected',
  'analysis.request_failed': 'AI analysis request failed',
  'analysis.request_stubbed': 'AI analysis requested',
  'recommendation.decided': 'Decision recorded',
  'execution.dispatch_stubbed': 'Execution dispatched',
  'settings.updated': 'Settings updated',
  'user.created': 'User created',
  'what_if.run': 'What-if run',
  'auth.login': 'Signed in',
  'auth.login_failed': 'Sign-in failed',
};

/** The backend stores the decision (APPROVE); the sample data stores the state it leads to (APPROVED). */
const DECISIONS: Record<string, string> = {
  APPROVE: 'Recommendation approved',
  APPROVED: 'Recommendation approved',
  REJECT: 'Recommendation rejected',
  REJECTED: 'Recommendation rejected',
  REQUEST_CHANGES: 'Changes requested on a recommendation',
  CHANGES_REQUESTED: 'Changes requested on a recommendation',
};

const ENTITIES: Record<string, string> = {
  DisruptionEvent: 'Disruption event',
  RiskCase: 'Risk case',
  Recommendation: 'Recommendation',
  Execution: 'Execution',
  Tenant: 'Company',
  User: 'User',
  Supplier: 'Supplier',
  PurchaseOrder: 'Purchase order',
};

const words = (code: string): string => {
  const s = code.replace(/[._]+/g, ' ').toLowerCase().replace(/\b(po|id|api|ai|erp)\b/g, (w) => w.toUpperCase());
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const entityName = (type: string): string => ENTITIES[type] ?? type;

export const stateName = (state: string): string => (STATE_LABELS as Record<string, string>)[state] ?? words(state);

/** An action without its row, for the filter. */
export const actionName = (action: string): string => {
  const known = actionLabel(action);
  return known !== action ? known : (ACTIONS[action] ?? words(action));
};

/** What happened, as a sentence. */
export function actionSentence(e: AuditEvent): string {
  if (e.action === 'risk_case.status_changed' && e.to_state) return `Risk case moved to ${stateName(e.to_state)}`;
  if (e.action === 'recommendation.decided') {
    const d = e.data.decision;
    if (typeof d !== 'string' || !d) return actionName(e.action);
    return DECISIONS[d] ?? `${actionName(e.action)}: ${words(d).toLowerCase()}`;
  }
  return actionName(e.action);
}

/** "Changed risk thresholds"; a value that already starts with its name ("PO-1001") stands alone. */
function fact(name: string, value: string): string {
  if (value.startsWith(`${name}-`)) return value;
  return `${name} ${/^[a-z]+(_[a-z]+)+$/.test(value) ? value.replace(/_/g, ' ') : plainText(value)}`;
}

/** The second line: the written reason, the state before, or the other facts of the row. */
export function detailText(e: AuditEvent): string {
  const reason = [e.data.reason, e.data.comments].find((v): v is string => typeof v === 'string' && !!v);
  if (reason) return plainText(reason);
  if (e.action === 'risk_case.status_changed') return e.from_state ? `From ${stateName(e.from_state)}` : '';
  return Object.entries(e.data)
    .filter(([k, v]) => k !== 'decision' && ['string', 'number', 'boolean'].includes(typeof v))
    .slice(0, 4)
    .map(([k, v]) => fact(words(k), String(v)))
    .join(', ');
}

export function actorName({ actor }: AuditEvent): { name: string; kind: string } {
  if (actor.type === 'USER') return { name: actor.id, kind: 'User' };
  if (actor.type === 'AGENT') return { name: actor.name, kind: 'AI agent' };
  return { name: actor.name, kind: actor.name === 'System' ? '' : 'Connected system' };
}

/** "2 Dec 2026, 10:16 UTC"; seconds where events follow each other closely. */
export function formatAt(iso: string, seconds = false): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const text = d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: seconds ? '2-digit' : undefined,
    timeZone: 'UTC',
  });
  return `${text} UTC`;
}
