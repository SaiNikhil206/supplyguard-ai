import { createContext, useContext, useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Horizontally scrollable table. Only when the content actually overflows does the scroll region
 * become a keyboard-reachable `role="region"` (tabIndex 0, labelled) so keyboard users can scroll it
 * (WCAG 2.1.1) without adding a useless tab stop when everything fits.
 */
export type TableDensity = 'comfortable' | 'compact';

interface TableCtx {
  density: TableDensity;
  sticky: boolean;
}
const TableContext = createContext<TableCtx>({ density: 'comfortable', sticky: false });

export interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Row padding. `comfortable` (default) = py-3 cells, `compact` = py-1.5 cells. */
  density?: TableDensity;
  /** Keep the header row pinned while the body scrolls (inside a region capped at `maxHeight`). */
  stickyHeader?: boolean;
  /** Scroll-region max height when `stickyHeader` is on. Any CSS length. Default 70vh. */
  maxHeight?: string;
  /** Alternate row tint. */
  zebra?: boolean;
}

export function Table({ className, density = 'comfortable', stickyHeader = false, maxHeight = '70vh', zebra = false, ...rest }: TableProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const check = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    const table = el.firstElementChild;
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, []);

  const label = rest['aria-label'];
  return (
    <div
      ref={wrapRef}
      style={stickyHeader ? { maxHeight } : undefined}
      className={cn('w-full overflow-x-auto', stickyHeader && 'overflow-y-auto', overflows && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
      {...(overflows ? { role: 'region', tabIndex: 0, 'aria-label': label ? `${label} (scrollable)` : 'Scrollable table' } : {})}
    >
      <TableContext.Provider value={{ density, sticky: stickyHeader }}>
        <table
          data-density={density}
          className={cn(
            'w-full caption-bottom border-collapse text-left text-sm text-foreground',
            zebra && '[&_tbody_tr:nth-child(even)]:bg-surface-2/40',
            className,
          )}
          {...rest}
        />
      </TableContext.Provider>
    </div>
  );
}

export function THead({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('border-b border-border bg-surface-2/70', className)} {...rest} />;
}

export function TBody({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('divide-y divide-border', className)} {...rest} />;
}

export function TR({ className, ...rest }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-surface-2/60', className)} {...rest} />;
}

export interface THProps extends ThHTMLAttributes<HTMLTableCellElement> {
  /** Right-align (use for numeric columns). */
  numeric?: boolean;
}

export function TH({ className, scope = 'col', numeric, ...rest }: THProps) {
  const { density, sticky } = useContext(TableContext);
  return (
    <th
      scope={scope}
      className={cn(
        'whitespace-nowrap px-3 text-xs font-semibold uppercase tracking-wide text-muted',
        density === 'compact' ? 'py-1.5' : 'py-2.5',
        numeric && 'text-right',
        sticky && 'sticky top-0 z-10 bg-surface-2 shadow-[inset_0_-1px_0_hsl(var(--border))]',
        className,
      )}
      {...rest}
    />
  );
}

export interface TDProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** Right-align with tabular figures (use for numbers and money). */
  numeric?: boolean;
  /** Truncate to one line with an ellipsis; string children also become the title tooltip. */
  truncate?: boolean;
  /** Max width for truncated cells (CSS length). Default 24rem. */
  maxWidth?: string;
}

export function TD({ className, numeric, truncate, maxWidth = '24rem', title, children, style, ...rest }: TDProps) {
  const { density } = useContext(TableContext);
  return (
    <td
      className={cn(
        'px-3 align-middle',
        density === 'compact' ? 'py-1.5' : 'py-3',
        numeric && 'text-right tabular-nums',
        truncate && 'truncate',
        className,
      )}
      title={title ?? (truncate && typeof children === 'string' ? children : undefined)}
      style={truncate ? { maxWidth, ...style } : style}
      {...rest}
    >
      {children}
    </td>
  );
}

export interface TableEmptyRowProps {
  colSpan: number;
  children?: ReactNode;
}

/** Full-width row for empty tables. */
export function TableEmptyRow({ colSpan, children = 'No data' }: TableEmptyRowProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-muted">
        {children}
      </td>
    </tr>
  );
}
