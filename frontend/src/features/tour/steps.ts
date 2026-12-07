import type { Role } from '@/api/types';

/** `case` resolves to the first risk case at run time (falls back to the Risk Command Center). */
export type TourRoute = string | 'case';

export interface TourStep {
  id: string;
  route: TourRoute;
  /** CSS selector; targets carry a `data-tour="..."` attribute. Omit for a centred card. */
  target?: string;
  title: string;
  /** Max ~25 words. */
  body: string;
  /** Optional "try this" line. */
  hint?: string;
  /** If set, only these roles see the step (mirrors the route guards). */
  roles?: readonly Role[];
}

export const TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'overview',
    route: '/',
    target: '[data-tour="overview-kpis"]',
    title: 'Overview KPIs',
    body: 'Start here: open risk cases, exposed spend and approvals waiting, refreshed from live supplier signals.',
  },
  {
    id: 'simulate',
    route: '/risk',
    target: '[data-tour="simulate-disruption"]',
    title: 'Simulate a supplier disruption',
    body: 'Trigger a realistic disruption event. SupplyGuard finds the affected purchase orders and opens a risk case.',
    hint: 'Pick a scenario, then run it.',
    roles: ['ADMIN'],
  },
  {
    id: 'impact',
    route: 'case',
    target: '[data-tour="impact-chain"]',
    title: 'Impact chain',
    body: 'Follow the event to affected suppliers, purchase orders and customer orders, with total exposure.',
  },
  {
    id: 'analysis',
    route: 'case',
    target: '[data-tour="ai-analysis"]',
    title: 'AI analysis and evidence',
    body: 'The AI explains the risk and cites evidence. Anything it cannot support is stated as missing, never invented.',
  },
  {
    id: 'approve',
    route: '/approvals',
    target: '[data-tour="page-header"]',
    title: 'Approve in the Approval Center',
    body: 'A person reviews each recommendation and decides. Nothing reaches the ERP without a recorded approval.',
    hint: 'Approve or reject a pending case.',
  },
  {
    id: 'verification',
    route: 'case',
    target: '[data-tour="executions"]',
    title: 'Verification badge',
    body: 'After an approved change runs, the badge shows whether the ERP now matches what was approved.',
  },
  {
    id: 'reconciliation',
    route: '/reconciliation',
    target: '[data-tour="page-header"]',
    title: 'Reconciliation',
    body: 'Compare ERP write-backs with approved changes to catch drift early.',
    roles: ['ADMIN', 'PROCUREMENT_MANAGER'],
  },
  {
    id: 'ai-usage',
    route: '/admin/ai-usage',
    target: '[data-tour="page-header"]',
    title: 'AI usage and budget',
    body: 'Track AI credits, spend limits and whether each capability is on, limited or paused.',
    roles: ['ADMIN'],
  },
  {
    id: 'lifecycle',
    route: '/lifecycle',
    target: '[data-tour="page-header"]',
    title: 'Supplier Lifecycle',
    body: 'Onboard, qualify, monitor and offboard suppliers in one place.',
  },
  {
    id: 'done',
    route: '/',
    title: "You're all set",
    body: 'Reopen this tour any time from the user menu (Help, Restart tour) or the ? button in the header.',
  },
];

/** Steps the given role may see; unknown role (not signed in) sees ungated steps only. */
export function stepsForRole(role: Role | undefined, steps: readonly TourStep[] = TOUR_STEPS): TourStep[] {
  return steps.filter((s) => !s.roles || (role !== undefined && s.roles.includes(role)));
}
