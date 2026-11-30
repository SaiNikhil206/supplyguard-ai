import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { TrendPoint } from '@/api/types';
import { CountUp, type StatDelta } from '@/components/patterns';
import { Skeleton } from '@/components/ui/Spinner';
import { cn } from '@/lib/utils';
import { Sparkline } from './charts/Sparkline';

export type KpiTone = 'violet' | 'sky' | 'indigo' | 'rose' | 'amber' | 'emerald';

const TONE: Record<KpiTone, { tile: string; stroke: string }> = {
  violet: { tile: 'bg-violet-500/10 text-violet-600 dark:text-violet-400', stroke: '#8b5cf6' },
  sky: { tile: 'bg-sky-500/10 text-sky-600 dark:text-sky-400', stroke: '#0ea5e9' },
  indigo: { tile: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400', stroke: '#6366f1' },
  rose: { tile: 'bg-rose-500/10 text-rose-600 dark:text-rose-400', stroke: '#f43f5e' },
  amber: { tile: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', stroke: '#f59e0b' },
  emerald: { tile: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', stroke: '#10b981' },
};

const CHIP = {
  good: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400',
  bad: 'bg-rose-500/10 text-rose-600 ring-rose-500/20 dark:text-rose-400',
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
}

/** KPI tile: tinted icon, big number, delta chip and (where a series exists) a sparkline. */
export function KpiCard({ label, value, icon, tone, delta, hint, trend, loading }: KpiCardProps) {
  const t = TONE[tone];
  return (
    <div
      aria-busy={loading || undefined}
      className="flex flex-col rounded-2xl border border-border/60 bg-card/80 p-5 shadow-sm backdrop-blur transition hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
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
          {trend && trend.length > 1 && (
            <div className="mt-2">
              <Sparkline data={trend} color={t.stroke} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
