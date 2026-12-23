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
  FileCheck2,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/api/types';
import { ROUTE_ROLES } from '@/auth/routeRoles';

export type NavGroup = 'Overview' | 'Supplier Safeguard' | 'Governance';

export interface NavItem {
  path: string;
  label: string;
  /** Short label for breadcrumbs. */
  short: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Only match the exact path (Overview). */
  end?: boolean;
  /** When set, the item is only shown to these roles. */
  roles?: Role[];
}

/** Heading is hidden for the first group (Overview stands alone). */
export const navGroups: NavGroup[] = ['Overview', 'Supplier Safeguard', 'Governance'];

/** One static nav: every group is always rendered; only the active highlight moves. */
export const navItems: NavItem[] = [
  { path: '/', label: 'Overview', short: 'Overview', icon: LayoutDashboard, group: 'Overview', end: true },
  { path: '/suppliers', label: 'Suppliers', short: 'Suppliers', icon: Factory, group: 'Supplier Safeguard' },
  { path: '/risk', label: 'Risk Command Center', short: 'Risk Command Center', icon: ShieldAlert, group: 'Supplier Safeguard' },
  { path: '/recommendations', label: 'Recommendations', short: 'Recommendations', icon: Sparkles, group: 'Supplier Safeguard' },
  { path: '/approvals', label: 'Approvals', short: 'Approvals', icon: CircleCheckBig, group: 'Supplier Safeguard' },
  { path: '/what-if', label: 'What-if', short: 'What-if', icon: GitCompareArrows, group: 'Supplier Safeguard' },
  { path: '/lifecycle', label: 'Supplier Lifecycle', short: 'Supplier Lifecycle', icon: Users, group: 'Governance' },
  { path: '/integrations', label: 'Integration Center', short: 'Integration Center', icon: Plug, group: 'Governance', roles: [...ROUTE_ROLES.integrations] },
  { path: '/audit', label: 'Audit Center', short: 'Audit Center', icon: ScrollText, group: 'Governance', roles: [...ROUTE_ROLES.audit] },
  { path: '/reconciliation', label: 'Reconciliation', short: 'Reconciliation', icon: FileCheck2, group: 'Governance', roles: [...ROUTE_ROLES.reconciliation] },
  { path: '/admin/ai-usage', label: 'AI Usage & Billing', short: 'AI Usage & Billing', icon: Coins, group: 'Governance', roles: ['ADMIN'] },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: Settings, group: 'Governance', roles: ['ADMIN'] },
];

/** Neutral icon tile: monochrome slate on a light-gray tile. The active item recolours it to the brand accent (see SidebarNav). */
export const navIconTile = 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300';
export const navIconTileActive = 'bg-primary/10 text-primary dark:bg-primary/20';
