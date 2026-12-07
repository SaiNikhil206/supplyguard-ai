import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Landmark, Pin, PinOff, Search, Shield, X, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { navGroups, navItems, navIconTile, navIconTileActive, type NavGroup, type NavItem } from './nav';
import { GROUPS_KEY, PINS_KEY, isBoolRecord, isStringArray, usePersistedState } from './sidebarV2/prefs';
import { useNavBadges, type NavBadge } from './sidebarV2/useNavBadges';

export interface SidebarNavV2Props {
  collapsed?: boolean;
  label?: string;
  onNavigate?: () => void;
}

const PINNED = 'Pinned';
const GROUP_ICON: Record<NavGroup | typeof PINNED, LucideIcon> = {
  Overview: Shield,
  'Supplier Safeguard': Shield,
  Governance: Landmark,
  [PINNED]: Pin,
};

const FOCUS = 'data-v2-focus';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar';

/** Soft layered "lift" used on hover; the translate is dropped when the user prefers reduced motion. */
const lift =
  'transition-[transform,box-shadow,background-color,color] duration-150 hover:-translate-y-px hover:bg-surface-2 hover:shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_10px_-4px_rgba(15,23,42,0.12)] motion-reduce:transition-none motion-reduce:hover:translate-y-0';

function CountBadge({ badge }: { badge?: NavBadge }) {
  if (!badge) return null;
  return (
    <>
      <span
        aria-hidden="true"
        data-testid="nav-badge"
        className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold leading-none text-primary-foreground"
      >
        {badge.count > 99 ? '99+' : badge.count}
      </span>
      <span className="sr-only">
        , {badge.count} {badge.noun}
      </span>
    </>
  );
}

function IconTile({ icon: Icon, active }: { icon: LucideIcon; active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors', active ? navIconTileActive : navIconTile)}
    >
      <Icon className="h-[1.05rem] w-[1.05rem]" />
    </span>
  );
}

interface RowProps {
  item: NavItem;
  badge?: NavBadge;
  pinned: boolean;
  onTogglePin: (path: string) => void;
  onNavigate?: () => void;
  idSuffix: string;
}

function NavRow({ item, badge, pinned, onTogglePin, onNavigate, idSuffix }: RowProps) {
  return (
    <li className="group/row relative" data-testid={`nav-row-${item.path}${idSuffix}`}>
      <NavLink
        to={item.path}
        end={item.end}
        onClick={onNavigate}
        {...{ [FOCUS]: '' }}
        className={({ isActive }) =>
          cn(
            'relative z-10 flex min-h-9 items-center gap-3 rounded-xl py-1 pl-1.5 pr-9 text-sm font-medium',
            focusRing,
            lift,
            isActive ? 'font-semibold text-primary hover:bg-transparent hover:shadow-none' : 'text-sidebar-fg hover:text-foreground',
          )
        }
      >
        {({ isActive }) => (
          <>
            <IconTile icon={item.icon} active={isActive} />
            <span className="truncate">{item.label}</span>
            <CountBadge badge={badge} />
          </>
        )}
      </NavLink>
      <button
        type="button"
        aria-pressed={pinned}
        aria-label={`${pinned ? 'Unpin' : 'Pin'} ${item.label}`}
        onClick={() => onTogglePin(item.path)}
        className={cn(
          'absolute right-1.5 top-1/2 z-20 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-sidebar-muted',
          'hover:bg-accent hover:text-foreground',
          focusRing,
          pinned ? 'opacity-100' : 'opacity-0 focus-visible:opacity-100 group-hover/row:opacity-100',
        )}
      >
        {pinned ? <PinOff aria-hidden="true" className="h-3.5 w-3.5" /> : <Pin aria-hidden="true" className="h-3.5 w-3.5" />}
      </button>
    </li>
  );
}

/* ---------------- Collapsed rail: icons + keyboard-reachable fly-outs ---------------- */

interface RailGroupProps {
  label: string;
  icon: LucideIcon;
  items: NavItem[];
  badges: Record<string, NavBadge>;
  onNavigate?: () => void;
}

function RailGroup({ label, icon: Icon, items, badges, onNavigate }: RailGroupProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const flyRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>();
  const wantFocus = useRef(false);
  const skipFocusOpen = useRef(false);
  const { pathname } = useLocation();
  const flyId = useId();

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (open && wantFocus.current) {
      wantFocus.current = false;
      flyRef.current?.querySelector<HTMLElement>('a')?.focus();
    }
  }, [open]);

  const show = () => {
    window.clearTimeout(timer.current);
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.top, left: r.right + 2 });
    setOpen(true);
  };
  const hideSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 150);
  };
  const enterFlyout = () => {
    if (open && flyRef.current) flyRef.current.querySelector<HTMLElement>('a')?.focus();
    else {
      wantFocus.current = true;
      show();
    }
  };
  const close = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  const hasActive = items.some((i) => (i.end ? pathname === i.path : pathname === i.path || pathname.startsWith(`${i.path}/`)));
  const total = items.reduce((n, i) => n + (badges[i.path]?.count ?? 0), 0);

  const onFlyKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const links = Array.from(flyRef.current?.querySelectorAll<HTMLElement>('a') ?? []);
    const i = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      const next = e.key === 'ArrowDown' ? (i + 1) % links.length : (i - 1 + links.length) % links.length;
      links[next]?.focus();
    } else if (e.key === 'Escape' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      close();
      skipFocusOpen.current = true;
      btnRef.current?.focus();
    }
  };

  return (
    <div
      ref={wrapRef}
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onFocus={() => {
        if (skipFocusOpen.current) skipFocusOpen.current = false;
        else show();
      }}
      onBlur={(e) => {
        const n = e.relatedTarget as Node | null;
        if (n && (wrapRef.current?.contains(n) || flyRef.current?.contains(n))) return;
        close();
      }}
    >
      <button
        ref={btnRef}
        type="button"
        {...{ [FOCUS]: '' }}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={open ? flyId : undefined}
        onClick={enterFlyout}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            enterFlyout();
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation();
            close();
          }
        }}
        className={cn(
          'relative z-10 flex h-11 w-full items-center justify-center rounded-xl text-sm',
          focusRing,
          lift,
          hasActive ? 'text-primary' : 'text-sidebar-fg',
        )}
      >
        <IconTile icon={Icon} active={hasActive} />
        {total > 0 && (
          <span aria-hidden="true" className="absolute right-2 top-1.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-sidebar" />
        )}
        {total > 0 && <span className="sr-only">, {total} items need attention</span>}
      </button>
      {open &&
        createPortal(
          <div
            id={flyId}
            ref={flyRef}
            role="group"
            aria-label={label}
            onKeyDown={onFlyKey}
            style={{ top: pos.top, left: pos.left }}
            className="fixed z-50 pl-1"
            data-testid={`rail-flyout-${label}`}
          >
            <div className="min-w-[13rem] rounded-xl border border-sidebar-border bg-popover/95 p-1.5 text-popover-foreground shadow-[0_2px_4px_rgba(15,23,42,0.06),0_12px_28px_-8px_rgba(15,23,42,0.22)] backdrop-blur-xl animate-in fade-in-0 slide-in-from-left-1 motion-reduce:animate-none">
              <div className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{label}</div>
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.end}
                      onClick={() => {
                        close();
                        onNavigate?.();
                      }}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-9 items-center gap-2.5 rounded-lg px-2 py-1 text-sm font-medium',
                          focusRing,
                          isActive ? 'bg-accent font-semibold text-accent-foreground' : 'text-popover-foreground hover:bg-surface-2',
                        )
                      }
                    >
                      <item.icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                      <CountBadge badge={badges[item.path]} />
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ---------------- Main component ---------------- */

/**
 * Advanced sidebar (R-33, beta). Same items, routes and role gating as SidebarNav (shared `nav.ts`), plus:
 * frosted depth styling, an animated active pill, collapsible groups, "Find a page" filter, count badges,
 * pinned pages and a collapsed rail with keyboard-reachable fly-outs.
 */
export function SidebarNavV2({ collapsed = false, label = 'Main', onNavigate }: SidebarNavV2Props) {
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const badges = useNavBadges();
  const badgeKey = JSON.stringify(badges);
  const [openGroups, setOpenGroups] = usePersistedState<Record<string, boolean>>(GROUPS_KEY, {}, isBoolRecord);
  const [pins, setPins] = usePersistedState<string[]>(PINS_KEY, [], isStringArray);
  const [query, setQuery] = useState('');
  const baseId = useId();

  const visible = useMemo(() => navItems.filter((n) => !n.roles || hasRole(...n.roles)), [hasRole]);
  const pinnedItems = pins.map((p) => visible.find((n) => n.path === p)).filter((n): n is NavItem => !!n);
  const isOpen = (g: string) => openGroups[g] !== false;
  const toggleGroup = (g: string, to?: boolean) => setOpenGroups((s) => ({ ...s, [g]: to ?? !(s[g] !== false) }));
  const togglePin = (path: string) => setPins((p) => (p.includes(path) ? p.filter((x) => x !== path) : [...p, path]));

  const q = query.trim().toLowerCase();
  const matches = q ? visible.filter((n) => n.label.toLowerCase().includes(q) || n.group.toLowerCase().includes(q)) : [];

  /* Animated active pill: one element translated to the active link (CSS transform only). */
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ y: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const root = listRef.current;
    const link = root?.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!root || !link) {
      setPill((prev) => (prev === null ? prev : null));
      return;
    }
    const a = root.getBoundingClientRect();
    const b = link.getBoundingClientRect();
    const y = b.top - a.top;
    setPill((prev) => (prev && prev.y === y && prev.h === b.height ? prev : { y, h: b.height }));
  }, [pathname, openGroups, pins, q, collapsed, badgeKey]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const root = e.currentTarget;
    const target = e.target as HTMLElement;
    const focusables = Array.from(root.querySelectorAll<HTMLElement>(`[${FOCUS}]`));
    const i = focusables.indexOf(target);
    const go = (n: number) => {
      e.preventDefault();
      focusables[(n + focusables.length) % focusables.length]?.focus();
    };
    if (target instanceof HTMLInputElement) {
      if (e.key === 'ArrowDown') go(i + 1);
      return;
    }
    if (i < 0) return;
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(focusables.length - 1);
    else if (!collapsed && target.dataset.group) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        toggleGroup(target.dataset.group, false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        toggleGroup(target.dataset.group, true);
      }
    }
  };

  const renderRow = (item: NavItem, suffix = '') => (
    <NavRow
      key={item.path + suffix}
      item={item}
      badge={badges[item.path]}
      pinned={pins.includes(item.path)}
      onTogglePin={togglePin}
      onNavigate={onNavigate}
      idSuffix={suffix}
    />
  );

  /* ---- collapsed rail ---- */
  if (collapsed) {
    return (
      <nav aria-label={label} onKeyDown={onKeyDown} className="flex flex-col gap-1.5 px-2 py-3" data-sidebar-version="v2">
        {pinnedItems.length > 0 && (
          <RailGroup label={PINNED} icon={Pin} items={pinnedItems} badges={badges} onNavigate={onNavigate} />
        )}
        {navGroups.map((group) => {
          const items = visible.filter((n) => n.group === group);
          if (items.length === 0) return null;
          if (items.length === 1) {
            const item = items[0];
            return (
              <Tooltip key={group}>
                <TooltipTrigger asChild>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    onClick={onNavigate}
                    aria-label={item.label}
                    {...{ [FOCUS]: '' }}
                    className={({ isActive }) =>
                      cn('flex h-11 w-full items-center justify-center rounded-xl', focusRing, lift, isActive ? 'text-primary hover:bg-transparent' : 'text-sidebar-fg')
                    }
                  >
                    {({ isActive }) => <IconTile icon={item.icon} active={isActive} />}
                  </NavLink>
                </TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }
          return <RailGroup key={group} label={group} icon={GROUP_ICON[group]} items={items} badges={badges} onNavigate={onNavigate} />;
        })}
      </nav>
    );
  }

  /* ---- expanded ---- */
  const section = (group: string, items: NavItem[], suffix: string, collapsible: boolean) => {
    const open = !collapsible || isOpen(group);
    const panelId = `${baseId}-${suffix || group}`.replace(/\s+/g, '-');
    return (
      <div key={group} className="flex flex-col gap-0.5" data-testid={`nav-group-${group}`}>
        {collapsible && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            data-group={group}
            {...{ [FOCUS]: '' }}
            onClick={() => toggleGroup(group)}
            className={cn(
              'flex min-h-6 w-full items-center justify-between rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-sidebar-muted',
              'hover:text-foreground',
              focusRing,
            )}
          >
            <span>{group}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn('h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none', !open && '-rotate-90')}
            />
          </button>
        )}
        <div id={panelId}>
          {open && <ul className="flex flex-col gap-0.5 animate-in fade-in-0 slide-in-from-top-1 motion-reduce:animate-none">{items.map((n) => renderRow(n, suffix))}</ul>}
        </div>
      </div>
    );
  };

  return (
    <nav aria-label={label} onKeyDown={onKeyDown} className="flex flex-col gap-3 px-3 py-3" data-sidebar-version="v2">
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-sidebar-muted">Navigate</span>
        <span
          data-testid="beta-chip"
          className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary dark:bg-primary/20"
        >
          Beta
        </span>
      </div>

      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-muted" />
        <input
          type="search"
          value={query}
          aria-label="Find a page"
          placeholder="Find a page"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.preventDefault();
              e.stopPropagation();
              setQuery('');
            } else if (e.key === 'Enter' && matches[0]) {
              e.preventDefault();
              navigate(matches[0].path);
              setQuery('');
              onNavigate?.();
            }
          }}
          {...{ [FOCUS]: '' }}
          className={cn(
            'h-9 w-full rounded-xl border border-sidebar-border bg-card/70 pl-8 pr-8 text-sm text-foreground shadow-[inset_0_1px_2px_rgba(15,23,42,0.06)] placeholder:text-sidebar-muted',
            '[&::-webkit-search-cancel-button]:appearance-none',
            focusRing,
          )}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery('')}
            className={cn('absolute right-1.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-sidebar-muted hover:bg-accent hover:text-foreground', focusRing)}
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {q ? `${matches.length} ${matches.length === 1 ? 'page matches' : 'pages match'}` : ''}
      </p>

      <div ref={listRef} className="relative flex flex-col gap-3">
        {pill && (
          <span
            aria-hidden="true"
            data-testid="active-pill"
            className={cn(
              'pointer-events-none absolute left-0 top-0 z-0 w-full rounded-xl bg-accent shadow-[0_1px_2px_rgba(15,23,42,0.08),inset_0_0_0_1px_hsl(var(--primary)/0.14)]',
              'transition-transform duration-300 ease-out motion-reduce:transition-none',
            )}
            style={{ height: pill.h, transform: `translateY(${pill.y}px)` }}
          />
        )}
        {q ? (
          matches.length > 0 ? (
            section('Results', matches, '-results', false)
          ) : (
            <p className="px-2 py-3 text-sm text-sidebar-muted">No pages match “{query.trim()}”.</p>
          )
        ) : (
          <>
            {pinnedItems.length > 0 && section(PINNED, pinnedItems, '-pinned', true)}
            {navGroups.map((group, i) => {
              const items = visible.filter((n) => n.group === group);
              if (items.length === 0) return null;
              return section(group, items, '', i > 0);
            })}
          </>
        )}
      </div>
    </nav>
  );
}
