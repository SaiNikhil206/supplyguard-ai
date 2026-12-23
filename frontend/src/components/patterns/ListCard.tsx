import { useRef, type FormEvent, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination, type PaginationProps } from '@/components/ui/Pagination';
import { cn } from '@/lib/utils';

export interface ListCardProps {
  /** Controls of the filter row, search first. */
  filters?: ReactNode;
  /** With a name the filter row is a search form. */
  filtersLabel?: string;
  /** Set while a filter is on: shows "Clear filters" at the end of the row. */
  onClearFilters?: () => void;
  /** Right end of the filter row. */
  aside?: ReactNode;
  /** Old rows are on screen while the next ones load. */
  stale?: boolean;
  /** One quiet line under a list of up to three rows. */
  hint?: ReactNode;
  pagination?: Omit<PaginationProps, 'className'>;
  /** Table, phone rows, skeleton, empty or error state. */
  children: ReactNode;
}

const ROW = 'flex flex-wrap items-center gap-2 border-b border-border px-5 py-3';
const FIRST_CONTROL = 'input, select, textarea, button';

/** One card that holds a list: filter row, rows, pages. */
export function ListCard({ filters, filtersLabel, onClearFilters, aside, stale, hint, pagination, children }: ListCardProps) {
  const row = useRef<HTMLDivElement & HTMLFormElement>(null);
  const clear = () => {
    onClearFilters?.();
    // The button that was clicked goes away with the filters.
    row.current?.querySelector<HTMLElement>(FIRST_CONTROL)?.focus();
  };
  const Row = (filtersLabel ? 'form' : 'div') as 'div';
  const rows = pagination?.total;

  return (
    <Card className="overflow-hidden p-0">
      {(filters || aside) && (
        <Row
          ref={row}
          className={ROW}
          {...(filtersLabel
            ? { role: 'search', 'aria-label': filtersLabel, onSubmit: (e: FormEvent) => e.preventDefault() }
            : {})}
        >
          {filters}
          {onClearFilters && (
            <Button type="button" variant="ghost" onClick={clear}>
              <X aria-hidden="true" className="h-4 w-4" />
              Clear filters
            </Button>
          )}
          {aside && <div className="ml-auto">{aside}</div>}
        </Row>
      )}
      <div aria-busy={stale || undefined} className={cn('transition-opacity', stale && 'opacity-60')}>
        {children}
      </div>
      {hint && (rows === undefined || (rows > 0 && rows <= 3)) && (
        <p className="border-t border-border px-5 py-4 text-center text-13 text-muted">{hint}</p>
      )}
      {pagination && <Pagination {...pagination} className="border-t border-border px-5 py-3" />}
    </Card>
  );
}

/** The link that covers its row (the row must be `relative`) and draws the focus ring around it. */
export function RowLink({ className, ...rest }: LinkProps) {
  return (
    <Link
      className={cn(
        'after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring',
        className,
      )}
      {...rest}
    />
  );
}
