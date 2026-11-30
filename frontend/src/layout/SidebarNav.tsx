import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { navGroups, navItems, toneTile, type NavItem } from './nav';

export interface SidebarNavProps {
  collapsed?: boolean;
  label?: string;
  onNavigate?: () => void;
}

/**
 * One static nav: every group is always rendered, only the active highlight moves.
 * `collapsed` = icon tiles only (coloured, with tooltips). Role-gated items are hidden for other roles.
 */
export function SidebarNav({ collapsed = false, label = 'Main', onNavigate }: SidebarNavProps) {
  const { hasRole } = useAuth();

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const link = (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.end}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        className={({ isActive }) =>
          cn(
            'group relative flex items-center gap-3 rounded-xl py-1.5 pl-1.5 pr-3 text-sm font-medium transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70',
            collapsed && 'justify-center px-1.5',
            isActive
              ? 'bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]'
              : 'text-sidebar-fg hover:bg-white/5 hover:text-white',
          )
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-400 to-orange-400"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:scale-105',
                toneTile[item.tone],
                isActive && 'ring-1 ring-white/20',
              )}
            >
              <Icon className="h-[1.05rem] w-[1.05rem]" />
            </span>
            <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
          </>
        )}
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

  return (
    <nav aria-label={label} className="flex flex-col gap-4 px-3 py-3">
      {navGroups.map((group, i) => {
        const items = navItems.filter((n) => n.group === group && (!n.roles || hasRole(...n.roles)));
        if (items.length === 0) return null;
        return (
          <div key={group} className="flex flex-col gap-0.5" data-testid={`nav-group-${group}`}>
            {i > 0 &&
              (collapsed ? (
                <div aria-hidden="true" className="mx-3 mb-1 h-px bg-sidebar-border" />
              ) : (
                <div className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-sidebar-muted">
                  {group}
                </div>
              ))}
            {items.map(renderItem)}
          </div>
        );
      })}
    </nav>
  );
}
