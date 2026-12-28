import { cn } from '@/lib/utils';

/** Shared look of both sidebars. */
export const navRowClass =
  'relative z-10 flex h-9 items-center gap-2.5 rounded-md px-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:h-11';

export const navGroupLabelClass = 'block text-xs font-medium text-sidebar-muted';

export const navTileClass = (active: boolean) =>
  cn(
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-sm transition-colors',
    active ? 'bg-primary text-primary-foreground shadow-button' : 'text-sidebar-muted',
  );

export const navIconClass = (active: boolean) => (active ? 'h-[15px] w-[15px]' : 'h-[18px] w-[18px]');

/**
 * Same test as NavLink. Rows need a plain string className: a tooltip trigger (Radix Slot) merges
 * classNames as strings and would turn NavLink's className function into text.
 */
export const isNavActive = (pathname: string, path: string, end?: boolean) =>
  pathname === path || (!end && pathname.startsWith(`${path}/`));
