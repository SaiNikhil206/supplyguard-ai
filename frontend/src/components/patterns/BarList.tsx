import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export type BarListTone = 'primary' | 'danger' | 'high' | 'warning' | 'success' | 'info';

export interface BarListItem {
  id: string;
  label: ReactNode;
  /** Drives the bar length, relative to the largest item. */
  value: number;
  /** The value as shown to the user. */
  display: ReactNode;
  hint?: ReactNode;
  to?: string;
  tone?: BarListTone;
}

export interface BarListProps {
  items: BarListItem[];
  'aria-label': string;
  className?: string;
}

const FILL: Record<BarListTone, string> = {
  primary: 'bg-primary',
  danger: 'bg-danger-fill',
  high: 'bg-high-fill',
  warning: 'bg-warning-fill',
  success: 'bg-success-fill',
  info: 'bg-info-fill',
};

/** Name left, value right, a bar below; three rows or more spread over the full height. */
export function BarList({ items, className, ...rest }: BarListProps) {
  const max = Math.max(...items.map((i) => i.value), 0);
  return (
    <ul aria-label={rest['aria-label']} className={cn('flex h-full flex-col gap-3.5', items.length > 2 && 'justify-between', className)}>
      {items.map((item) => (
        <li key={item.id}>
          <div className="flex items-baseline justify-between gap-3">
            {item.to ? (
              <Link to={item.to} className="-mx-1 -my-1 min-w-0 truncate rounded-sm px-1 py-1 font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {item.label}
              </Link>
            ) : (
              <span className="min-w-0 truncate font-medium">{item.label}</span>
            )}
            <span className="shrink-0 font-semibold">{item.display}</span>
          </div>
          {item.hint != null && <p className="text-13 text-muted">{item.hint}</p>}
          <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-surface-3">
            <div className={cn('h-full rounded-full', FILL[item.tone ?? 'primary'])} style={{ width: `${max > 0 ? (Math.max(item.value, 0) / max) * 100 : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
