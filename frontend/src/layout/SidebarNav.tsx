import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, LayoutGrid, Plug, ScrollText, Settings, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Tooltip, TooltipContent, TooltipTrigger, type BadgeTone } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { useAgents } from '@/api/queries';
import type { AgentStatus, Role } from '@/api/types';
import { findActiveAgent } from '@/features/agents/agentNav';

export interface SidebarNavProps {
  collapsed?: boolean;
  label?: string;
  onNavigate?: () => void;
}

interface Item {
  path: string;
  label: string;
  icon: LucideIcon;
  roles?: Role[];
  /** Force the active style (e.g. "Agents" stays active inside an agent). */
  active?: boolean;
  end?: boolean;
}

const GLOBAL_TOP: Item[] = [{ path: '/', label: 'Overview', icon: LayoutDashboard, end: true }];
const GOVERN: Item[] = [
  { path: '/integrations', label: 'Integration Center', icon: Plug },
  { path: '/audit', label: 'Audit Center', icon: ScrollText },
  { path: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN'] },
];

const STATUS: Record<AgentStatus, { label: string; tone: BadgeTone }> = {
  ACTIVE: { label: 'Active', tone: 'success' },
  PAUSED: { label: 'Paused', tone: 'warning' },
  BLOCKED: { label: 'Blocked', tone: 'danger' },
};

/**
 * Three blocks, each item once: global top (Overview, Agents), the active agent's screens
 * (only inside an agent) and Govern (Integrations, Audit, Settings). `collapsed` = icons only.
 */
export function SidebarNav({ collapsed = false, label = 'Main', onNavigate }: SidebarNavProps) {
  const { pathname } = useLocation();
  const { hasRole } = useAuth();
  const { data: agents } = useAgents();
  const agent = findActiveAgent(pathname);
  const status = agent ? agents?.find((a) => a.id === agent.id)?.status : undefined;
  const badge = status ? STATUS[status] : undefined;
  const inHub = pathname === '/agents' || pathname.startsWith('/agents/');

  const top: Item[] = [
    ...GLOBAL_TOP,
    { path: '/agents', label: 'Agents', icon: LayoutGrid, active: inHub || !!agent },
  ];
  const agentItems: Item[] = (agent?.sidebar ?? []).map((s) => ({
    path: s.path,
    label: s.label,
    icon: s.icon,
    roles: s.roles,
  }));

  const renderItem = (item: Item) => {
    if (item.roles && !hasRole(...item.roles)) return null;
    const Icon = item.icon;
    const link = (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.end ?? item.path === '/agents'}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            collapsed && 'justify-center px-2',
            (item.active ?? isActive)
              ? 'bg-primary text-primary-foreground shadow-soft'
              : 'text-sidebar-fg hover:bg-primary/10 hover:text-primary',
          )
        }
      >
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
        <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
      </NavLink>
    );
    if (!collapsed) return link;
    return (
      <Tooltip key={item.path}>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent side="right">{item.label}</TooltipContent>
      </Tooltip>
    );
  };

  const block = (key: string, heading: ReactNode, items: Item[], extra?: ReactNode) => {
    const rendered = items.map(renderItem).filter(Boolean);
    if (rendered.length === 0) return null;
    return (
      <div key={key} className="flex flex-col gap-1" data-testid={`nav-block-${key}`}>
        {heading && (
          <div
            className={cn(
              'flex items-center justify-between gap-2 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-sidebar-muted',
              collapsed && 'sr-only',
            )}
          >
            <span className="truncate">{heading}</span>
            {extra}
          </div>
        )}
        {rendered}
      </div>
    );
  };

  return (
    <nav aria-label={label} className="flex flex-col gap-5 px-3 py-4">
      {block('global', null, top)}
      {agent &&
        block(
          'agent',
          agent.name,
          agentItems,
          badge && !collapsed ? (
            <Badge tone={badge.tone} className="px-1.5 py-0 text-[10px] normal-case tracking-normal">
              {badge.label}
            </Badge>
          ) : undefined,
        )}
      {block('govern', 'Govern', GOVERN)}
    </nav>
  );
}
