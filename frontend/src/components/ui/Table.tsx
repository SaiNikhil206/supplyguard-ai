import { createContext, useContext, useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from 'react';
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
  /** Keep the header row pinned while the body scrolls (inside a region capped at `maxHeight`). On by default. */
  stickyHeader?: boolean;
  /** Scroll-region max height when `stickyHeader` is on. Any CSS length. Default 70vh. */
  maxHeight?: string;
  /** Alternate row tint. */
  zebra?: boolean;
}

export function Table({ className, density = 'comfortable', stickyHeader = true, maxHeight = '70vh', zebra = false, ...rest }: TableProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  /** Which side still hides columns; drives the edge shadow. */
  const [edge, setEdge] = useState<'left' | 'right' | 'both'>();

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const check = () => {
      // Either direction: a sticky-header table capped in height scrolls down, and keyboard users must reach that too.
      setOverflows(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdge(left && right ? 'both' : left ? 'left' : right ? 'right' : undefined);
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    ro?.observe(el);
    const table = el.firstElementChild;
    if (table) ro?.observe(table);
    return () => {
      el.removeEventListener('scroll', check);
      ro?.disconnect();
    };
  }, []);

  const label = rest['aria-label'];
  const labelledBy = rest['aria-labelledby'];
  const suffixId = useId();
  const regionName = label
    ? { 'aria-label': `${label} (scrollable)` }
    : labelledBy
      ? { 'aria-labelledby': `${labelledBy} ${suffixId}` }
      : { 'aria-label': 'Scrollable table' };
  return (
    <div
      ref={wrapRef}
      data-scroll={edge}
      style={stickyHeader ? { maxHeight } : undefined}
      className={cn(
        'w-full overflow-x-auto',
        'data-[scroll=right]:shadow-[inset_-14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
        'data-[scroll=left]:shadow-[inset_14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
        'data-[scroll=both]:shadow-[inset_14px_0_10px_-12px_hsl(var(--shadow)/0.3),inset_-14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
        stickyHeader && 'overflow-y-auto scroll-pt-10', // Drawn inside the region: a card with overflow-hidden would clip anything outside it (WCAG 2.4.7).
        overflows && 'focus-visible:[outline-style:solid] focus-visible:outline-2 focus-visible:!-outline-offset-2 focus-visible:outline-ring')}
      {...(overflows ? { role: 'region', tabIndex: 0, ...regionName } : {})}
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
      {overflows && !label && labelledBy && (
        <span id={suffixId} hidden>
          (scrollable)
        </span>
      )}
    </div>
  );
}

export function THead({ className, ...rest }: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn('border-b border-border bg-surface-2/60', className)} {...rest} />;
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
        'whitespace-nowrap px-3 text-13 font-medium text-muted first:pl-5 last:pr-5',
        density === 'compact' ? 'py-1.5' : 'h-10 py-2.5',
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
        'px-3 align-middle first:pl-5 last:pr-5',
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
