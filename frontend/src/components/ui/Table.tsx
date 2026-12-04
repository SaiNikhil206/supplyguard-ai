import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode, type TdHTMLAttributes, type ThHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/**
 * Horizontally scrollable table. Only when the content actually overflows does the scroll region
 * become a keyboard-reachable `role="region"` (tabIndex 0, labelled) so keyboard users can scroll it
 * (WCAG 2.1.1) without adding a useless tab stop when everything fits.
 */
export function Table({ className, ...rest }: HTMLAttributes<HTMLTableElement>) {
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
      className={cn('w-full overflow-x-auto', overflows && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
      {...(overflows ? { role: 'region', tabIndex: 0, 'aria-label': label ? `${label} (scrollable)` : 'Scrollable table' } : {})}
    >
      <table className={cn('w-full caption-bottom border-collapse text-left text-sm text-foreground', className)} {...rest} />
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

export function TH({ className, scope = 'col', ...rest }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope={scope}
      className={cn('px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted', className)}
      {...rest}
    />
  );
}

export function TD({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-3 py-3 align-middle', className)} {...rest} />;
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
