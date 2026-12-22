import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export interface PaginationProps {
  /** 1-based. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  'aria-label'?: string;
  /** Accessible name of the back button. */
  previousLabel?: string;
  className?: string;
}

/** "1 to 20 of 134", "Page 1 of 7", two arrow buttons. */
export function Pagination({ page, pageSize, total, onPageChange, previousLabel = 'Previous', className, ...rest }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label={rest['aria-label'] ?? 'Pagination'} className={cn('flex flex-wrap items-center justify-between gap-3 text-13 text-muted', className)}>
      <span>{total === 0 ? '0 results' : `${from} to ${to} of ${total}`}</span>
      <span className="flex items-center gap-2">
        <span aria-live="polite">
          Page {page} of {pages}
        </span>
        <Button variant="secondary" size="icon" className="h-8 w-8" aria-label={previousLabel} disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
        </Button>
        <Button variant="secondary" size="icon" className="h-8 w-8" aria-label="Next" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </Button>
      </span>
    </nav>
  );
}
