import { useId } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useSlidingIndicator } from '@/lib/useSlidingIndicator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { navGroups, navItems, type NavItem } from './nav';
import { isNavActive, navGroupLabelClass, navIconClass, navRowClass, navTileClass } from './navStyles';
import { useNavBadges } from './sidebarV2/useNavBadges';

export interface SidebarNavProps {
  collapsed?: boolean;
  label?: string;
  onNavigate?: () => void;
}

/**
 * One static nav: every group is always rendered; a white pill slides to the active item.
 * `collapsed` = centred icons with tooltips. Role-gated items are hidden for other roles.
 */
export function SidebarNav({ collapsed = false, label = 'Main', onNavigate }: SidebarNavProps) {
  const { hasRole } = useAuth();
  const badges = useNavBadges();
  const indicator = useSlidingIndicator<HTMLElement>();
  const badgeId = useId();
  const { pathname } = useLocation();

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const badge = badges[item.path];
    const describedBy = badge ? `${badgeId}${item.path}` : undefined;
    const active = isNavActive(pathname, item.path, item.end);
    const link = (
      <NavLink
        to={item.path}
        end={item.end}
        onClick={onNavigate}
        aria-label={collapsed ? item.label : undefined}
        aria-describedby={describedBy}
        className={cn(
          navRowClass,
          collapsed && 'justify-center px-0',
          active
            ? // Own pill until the sliding one has measured.
              'bg-card font-semibold text-foreground shadow-raised ring-1 ring-border group-data-[indicator]/nav:bg-transparent group-data-[indicator]/nav:shadow-none group-data-[indicator]/nav:ring-0'
            : 'font-medium text-sidebar-fg hover:bg-foreground/5 hover:text-foreground',
        )}
      >
        {({ isActive }) => (
          <>
            <span aria-hidden="true" className={navTileClass(isActive)}>
              <Icon className={navIconClass(isActive)} strokeWidth={isActive ? 2.1 : 1.8} />
            </span>
            <span className={cn('truncate', collapsed && 'sr-only')}>{item.label}</span>
            {badge && (
              <span
                aria-hidden="true"
                data-testid="nav-badge"
                className={cn(
                  'rounded-full bg-primary',
                  collapsed
                    ? 'absolute right-2 top-1 h-2 w-2'
                    : 'ml-auto inline-flex h-5 min-w-5 items-center justify-center px-1.5 text-xs font-semibold text-primary-foreground',
                )}
              >
                {!collapsed && (badge.count > 99 ? '99+' : badge.count)}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
    return (
      <li key={item.path}>
        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        ) : (
          link
        )}
        {badge && (
          <span id={describedBy} className="sr-only">
            {badge.count} {badge.noun}
          </span>
        )}
      </li>
    );
  };

  return (
    <nav
      ref={indicator}
      aria-label={label}
      className={cn(
        'group/nav relative flex flex-col gap-5 px-3 pb-3 pt-2',
        'data-[indicator]:before:absolute data-[indicator]:before:left-0 data-[indicator]:before:top-0 data-[indicator]:before:h-[var(--indicator-h)] data-[indicator]:before:w-[var(--indicator-w)]',
        'data-[indicator]:before:translate-x-[var(--indicator-x)] data-[indicator]:before:translate-y-[var(--indicator-y)] data-[indicator]:before:rounded-md data-[indicator]:before:bg-card data-[indicator]:before:shadow-raised data-[indicator]:before:ring-1 data-[indicator]:before:ring-border',
        'data-[indicator=animate]:before:transition-all data-[indicator=animate]:before:duration-slow motion-reduce:before:transition-none',
      )}
    >
      {navGroups.map((group, i) => {
        const items = navItems.filter((n) => n.group === group && (!n.roles || hasRole(...n.roles)));
        if (items.length === 0) return null;
        return (
          <div key={group} data-testid={`nav-group-${group}`}>
            {i > 0 &&
              (collapsed ? (
                <div aria-hidden="true" className="mx-2 -mt-2.5 mb-2.5 h-px bg-sidebar-border" />
              ) : (
                <p className={cn(navGroupLabelClass, 'mb-1 px-2.5')}>{group}</p>
              ))}
            <ul className="space-y-0.5">{items.map(renderItem)}</ul>
          </div>
        );
      })}
    </nav>
  );
}
