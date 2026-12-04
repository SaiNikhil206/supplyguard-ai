import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { TrendPoint } from '@/api/types';
import { CountUp, type StatDelta } from '@/components/patterns';
import { Skeleton } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import { Sparkline } from './charts/Sparkline';

export type KpiTone = 'violet' | 'sky' | 'indigo' | 'rose' | 'amber' | 'emerald';

// v3.1: icon tiles and sparklines are neutral/brand for every tone; the delta chip is the only semantic colour.
const NEUTRAL_TILE = 'bg-surface-2 text-muted';
const TONE: Record<KpiTone, { tile: string; stroke: string }> = {
  violet: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
  sky: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
  indigo: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
  rose: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
  amber: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
  emerald: { tile: NEUTRAL_TILE, stroke: 'hsl(var(--primary))' },
};

const CHIP = {
  good: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300',
  bad: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:text-rose-300',
  neutral: 'bg-foreground/5 text-muted ring-border',
} as const;

export interface KpiCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone: KpiTone;
  delta?: StatDelta;
  hint?: string;
  /** Only passed when the API has a series for this metric. */
  trend?: TrendPoint[];
  loading?: boolean;
  /** Makes the whole tile a link to the list behind the number. */
  to?: string;
}

/** KPI tile: tinted icon, big number, delta chip and (where a series exists) a sparkline. */
export function KpiCard({ label, value, icon, tone, delta, hint, trend, loading, to }: KpiCardProps) {
  const t = TONE[tone];
  return (
    <div
      aria-busy={loading || undefined}
      className="relative flex flex-col rounded-2xl border border-border/60 bg-card/80 p-5 shadow-sm backdrop-blur transition hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          {to ? (
            <Link
              to={to}
              className="rounded-sm after:absolute after:inset-0 after:rounded-2xl hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {label}
            </Link>
          ) : (
            label
          )}
        </div>
        <div aria-hidden="true" className={cn('flex h-9 w-9 items-center justify-center rounded-xl [&_svg]:h-4 [&_svg]:w-4', t.tile)}>
          {icon}
        </div>
      </div>
      {loading ? (
        <div data-testid="kpi-skeleton" className="mt-3 space-y-2">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <>
          <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {typeof value === 'number' ? <CountUp value={value} /> : value}
          </div>
          <div className="mt-2 flex min-h-[1.5rem] flex-wrap items-center gap-2">
            {delta && (
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ring-1',
                  CHIP[delta.tone],
                )}
              >
                {delta.direction === 'up' ? (
                  <ArrowUp aria-hidden="true" className="h-3 w-3" />
                ) : (
                  <ArrowDown aria-hidden="true" className="h-3 w-3" />
                )}
                {delta.value}
                <span className="sr-only">{delta.direction === 'up' ? ' increase' : ' decrease'}</span>
              </span>
            )}
            {hint && <span className="text-xs text-muted">{hint}</span>}
          </div>
          {trend && trend.length > 2 && (
            <div className="mt-2">
              <Sparkline data={trend} color={t.stroke} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
