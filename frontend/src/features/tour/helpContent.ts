import type { Role } from '@/api/types';

export interface PageHelpEntry {
  /** One line: what the page is for. */
  purpose: string;
  /** The key action to take here. */
  action: string;
}

/** Longest matching path prefix wins. */
const HELP: Record<string, PageHelpEntry> = {
  '/': { purpose: 'A summary of supplier risk, exposed spend and approvals across your tenant.', action: 'Open a KPI or card to drill into the cases behind it.' },
  '/my-work': { purpose: 'Approvals, failed executions and expiring documents waiting for you.', action: 'Open an item to act on it.' },
  '/suppliers': { purpose: 'All suppliers with risk level and performance in one list.', action: 'Open a supplier to see its history and open cases.' },
  '/risk': { purpose: 'Every disruption-driven risk case, ranked by severity.', action: 'Open a case to see its impact chain and AI analysis.' },
  '/recommendations': { purpose: 'AI-recommended recovery options for open cases, with evidence.', action: 'Open a recommendation to review it before approval.' },
  '/approvals': { purpose: 'Where a person approves or rejects a change before it reaches the ERP.', action: 'Pick a pending case, then approve or reject it.' },
  '/what-if': { purpose: 'Try a disruption scenario and compare outcomes without changing anything.', action: 'Choose a scenario and run the simulation.' },
  '/lifecycle': { purpose: 'Onboard, qualify, monitor and offboard suppliers.', action: 'Pick a supplier to move it to its next stage.' },
  '/integrations': { purpose: 'Health of the connected systems that feed SupplyGuard.', action: 'Check a connection and retry anything unhealthy.' },
  '/audit': { purpose: 'A tamper-evident record of who did what and when.', action: 'Filter by actor or action to trace a decision.' },
  '/reconciliation': { purpose: 'Compares ERP write-backs with the approved changes to catch drift.', action: 'Review mismatches and resolve each one.' },
  '/admin/ai-usage': { purpose: 'AI credits, spend and limits for each capability.', action: 'Review spend against the budget and each capability state.' },
  '/settings': { purpose: 'Tenant-level settings for AI, notifications and thresholds.', action: 'Change a setting, then save.' },
  '/profile': { purpose: 'Your account details and notification preferences.', action: 'Update your details, then save.' },
};

const FALLBACK: PageHelpEntry = { purpose: 'SupplyGuard AI finds supplier disruptions and guides the recovery.', action: 'Use the sidebar to open a page.' };

/** For roles that never receive approval or failed-execution items (R-24). */
const MY_WORK_READER: PageHelpEntry = { purpose: 'Expired and expiring supplier documents that need attention.', action: 'Open an item to see the document.' };

export function helpForPath(pathname: string, role?: Role): PageHelpEntry {
  if (pathname === '/my-work' && (role === 'VIEWER' || role === 'OPS_MANAGER')) return MY_WORK_READER;
  if (pathname === '/') return HELP['/'];
  const key = Object.keys(HELP)
    .filter((k) => k !== '/' && (pathname === k || pathname.startsWith(`${k}/`)))
    .sort((a, b) => b.length - a.length)[0];
  return key ? HELP[key] : FALLBACK;
}
