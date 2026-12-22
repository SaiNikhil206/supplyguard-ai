import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Skeleton } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import { CountUp } from './CountUp';

export type StatStripTone = 'neutral' | 'danger' | 'high' | 'warning' | 'success' | 'info';

export interface StatItem {
  id?: string;
  label: string;
  /** A number gets a count-up; any node is rendered as is. */
  value: ReactNode;
  hint?: ReactNode;
  delta?: { label: string; tone: 'good' | 'bad' | 'neutral'; direction?: 'up' | 'down' };
  icon?: ReactNode;
  tone?: StatStripTone;
  /** Makes the cell a link. */
  to?: string;
  /** Makes the cell a button (with `pressed`, a filter toggle). */
  onClick?: () => void;
  pressed?: boolean;
  ariaLabel?: string;
  testId?: string;
}

export interface StatStripProps {
  items: StatItem[];
  /** Number of skeleton cells to show instead of the items. */
  loading?: number;
  'aria-label'?: string;
  className?: string;
}

// No empty cell at any width.
const COLUMNS: Record<number, string> = {
  1: 'grid grid-cols-1',
  2: 'grid grid-cols-2',
  3: 'grid grid-cols-1 sm:grid-cols-3',
  4: 'grid grid-cols-2 lg:grid-cols-4',
  5: 'grid grid-cols-2 lg:grid-cols-5 [&>*:last-child]:col-span-2 lg:[&>*:last-child]:col-span-1',
  6: 'grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-6',
};
const WRAP = 'flex flex-wrap [&>*]:min-w-[10rem] [&>*]:flex-1';

const ICON_TONE: Record<StatStripTone, string> = {
  neutral: 'text-muted',
  danger: 'text-danger',
  high: 'text-high',
  warning: 'text-warning',
  success: 'text-success',
  info: 'text-info',
};
const TILE_TONE: Record<StatStripTone, string> = {
  neutral: 'bg-surface-2 text-muted',
  danger: 'bg-danger-soft text-danger',
  high: 'bg-high-soft text-high',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  info: 'bg-info-soft text-info',
};
const DELTA_TONE = { good: 'text-success', bad: 'text-danger', neutral: 'text-muted' } as const;

const TONE_WORD = { good: 'favourable', bad: 'unfavourable', neutral: 'neutral' } as const;

function Value({ value }: { value: ReactNode }) {
  return <>{typeof value === 'number' ? <CountUp value={value} /> : value}</>;
}

function Extra({ item }: { item: StatItem }) {
  const { delta, hint } = item;
  return (
    <>
      {delta && (
        <span className={cn('inline-flex items-center gap-0.5 text-13 font-semibold', DELTA_TONE[delta.tone])}>
          {delta.direction === 'up' && <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />}
          {delta.direction === 'down' && <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />}
          {delta.label}
          {delta.direction && (
            <span className="sr-only">
              {delta.direction === 'up' ? ' increase' : ' decrease'}, {TONE_WORD[delta.tone]}
            </span>
          )}
        </span>
      )}
      {hint != null && <span className="text-13 text-muted">{hint}</span>}
    </>
  );
}

const icon16 = '[&_svg]:h-4 [&_svg]:w-4';

/** Body of a link or button cell; spans only, since a button cannot hold a `<dl>`. */
function CellBody({ item }: { item: StatItem }) {
  const tone = item.tone ?? 'neutral';
  const tile = item.icon != null && tone !== 'neutral';
  return (
    <>
      {tile && (
        <span aria-hidden="true" className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-md [&_svg]:h-[18px] [&_svg]:w-[18px]', TILE_TONE[tone])}>
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-13 text-muted">
          {!tile && item.icon != null && (
            <span aria-hidden="true" className={icon16}>
              {item.icon}
            </span>
          )}
          {item.label}
        </span>
        <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            <Value value={item.value} />
          </span>
          <Extra item={item} />
        </span>
      </span>
      {item.pressed && (
        <span aria-hidden="true" className="absolute right-3 top-3 text-13 font-medium text-primary sm:right-5 sm:top-4">
          Filtered
        </span>
      )}
    </>
  );
}

/** One card of metrics separated by hairlines. */
export function StatStrip({ items, loading, className, ...rest }: StatStripProps) {
  const label = rest['aria-label'];
  const count = loading || items.length;
  const layout = cn(COLUMNS[count] ?? WRAP, 'gap-px');
  const interactive = items.some((i) => i.to || i.onClick);

  let body: ReactNode;
  if (loading) {
    body = (
      <div className={layout}>
        {Array.from({ length: loading }, (_, i) => (
          <div key={i} data-testid="stat-skeleton" className="space-y-2 bg-card px-5 py-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-16" />
          </div>
        ))}
      </div>
    );
  } else if (interactive) {
    body = (
      <ul className={layout}>
        {items.map((item) => {
          const cell = cn(
            'relative flex w-full items-center gap-3 px-4 py-4 text-left transition-colors sm:px-5',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            item.pressed ? 'bg-accent' : (item.to || item.onClick) && 'hover:bg-surface-2/60',
          );
          return (
            <li key={item.id ?? item.label} className="flex bg-card">
              {item.to ? (
                <Link to={item.to} onClick={item.onClick} aria-label={item.ariaLabel} data-testid={item.testId} className={cell}>
                  <CellBody item={item} />
                </Link>
              ) : item.onClick ? (
                <button type="button" onClick={item.onClick} aria-pressed={item.pressed} aria-label={item.ariaLabel} data-testid={item.testId} className={cell}>
                  <CellBody item={item} />
                </button>
              ) : (
                <div aria-label={item.ariaLabel} data-testid={item.testId} className={cell}>
                  <CellBody item={item} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    );
  } else {
    body = (
      <dl className={layout}>
        {items.map((item) => (
          <div key={item.id ?? item.label} data-testid={item.testId} className="bg-card px-5 py-4">
            <dt className="flex items-center gap-2 text-13 text-muted">
              {item.icon != null && (
                <span aria-hidden="true" className={cn(icon16, ICON_TONE[item.tone ?? 'neutral'])}>
                  {item.icon}
                </span>
              )}
              {item.label}
            </dt>
            <dd className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
              <span className="text-2xl font-semibold tracking-[-0.02em]">
                <Value value={item.value} />
              </span>
              <Extra item={item} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <div
      role={label ? 'group' : undefined}
      aria-label={label}
      aria-busy={loading ? true : undefined}
      className={cn('overflow-hidden rounded-lg border border-border bg-border shadow-soft', className)}
    >
      {body}
    </div>
  );
}
