import {
  LayoutDashboard,
  Factory,
  ShieldAlert,
  Sparkles,
  CircleCheckBig,
  GitCompareArrows,
  Users,
  Plug,
  ScrollText,
  Coins,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/api/types';
import { ROUTE_ROLES } from '@/auth/routeRoles';

export type NavGroup = 'Overview' | 'Supplier Safeguard' | 'Governance';
export type NavTone = 'violet' | 'sky' | 'rose' | 'amber' | 'emerald' | 'fuchsia' | 'cyan' | 'orange' | 'indigo' | 'slate';

export interface NavItem {
  path: string;
  label: string;
  /** Short label for breadcrumbs. */
  short: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Colour of the icon tile. */
  tone: NavTone;
  /** Only match the exact path (Overview). */
  end?: boolean;
  /** When set, the item is only shown to these roles. */
  roles?: Role[];
}

/** Heading is hidden for the first group (Overview stands alone). */
export const navGroups: NavGroup[] = ['Overview', 'Supplier Safeguard', 'Governance'];

/** One static nav: every group is always rendered; only the active highlight moves. */
export const navItems: NavItem[] = [
  { path: '/', label: 'Overview', short: 'Overview', icon: LayoutDashboard, group: 'Overview', tone: 'violet', end: true },
  { path: '/suppliers', label: 'Suppliers', short: 'Suppliers', icon: Factory, group: 'Supplier Safeguard', tone: 'sky' },
  { path: '/risk', label: 'Risk Command Center', short: 'Risk Command Center', icon: ShieldAlert, group: 'Supplier Safeguard', tone: 'rose' },
  { path: '/recommendations', label: 'Recommendations', short: 'Recommendations', icon: Sparkles, group: 'Supplier Safeguard', tone: 'amber' },
  { path: '/approvals', label: 'Approvals', short: 'Approvals', icon: CircleCheckBig, group: 'Supplier Safeguard', tone: 'emerald' },
  { path: '/what-if', label: 'What-if', short: 'What-if', icon: GitCompareArrows, group: 'Supplier Safeguard', tone: 'fuchsia' },
  { path: '/lifecycle', label: 'Supplier Lifecycle', short: 'Supplier Lifecycle', icon: Users, group: 'Governance', tone: 'cyan' },
  { path: '/integrations', label: 'Integration Center', short: 'Integration Center', icon: Plug, group: 'Governance', tone: 'indigo', roles: [...ROUTE_ROLES.integrations] },
  { path: '/audit', label: 'Audit Center', short: 'Audit Center', icon: ScrollText, group: 'Governance', tone: 'slate', roles: [...ROUTE_ROLES.audit] },
  { path: '/admin/ai-usage', label: 'AI Usage & Billing', short: 'AI Usage & Billing', icon: Coins, group: 'Governance', tone: 'orange', roles: ['ADMIN'] },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: Settings, group: 'Governance', tone: 'violet', roles: ['ADMIN'] },
];

/** Static class strings (Tailwind must see them whole). Tile = tinted square behind the icon (pastel on the light sidebar, translucent on the dark one). */
export const toneTile: Record<NavTone, string> = {
  violet: 'bg-violet-100 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300',
  sky: 'bg-sky-100 text-sky-600 dark:bg-sky-400/20 dark:text-sky-300',
  rose: 'bg-rose-100 text-rose-600 dark:bg-rose-400/20 dark:text-rose-300',
  amber: 'bg-amber-100 text-amber-600 dark:bg-amber-400/20 dark:text-amber-300',
  emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-600 dark:bg-fuchsia-400/20 dark:text-fuchsia-300',
  cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-400/20 dark:text-cyan-300',
  orange: 'bg-orange-100 text-orange-600 dark:bg-orange-400/20 dark:text-orange-300',
  indigo: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-300',
  slate: 'bg-slate-100 text-slate-600 dark:bg-slate-400/20 dark:text-slate-300',
};
