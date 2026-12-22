import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { DashboardSummary } from '@/api/types';
import { compactInr, shortDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ExposureTrendChart } from './TrendCharts';
import { hasTrend, trendDelta } from './format';
import { CompactMoney } from './money';
import { recoveryRate } from '@/lib/overviewStats';

const heroLink =
  'rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white coarse:inline-flex coarse:min-h-11 coarse:items-center';

/** The one strong moment on the page: value at risk, what was recovered and the exposure trend. */
export function ExposureHero({ data, className }: { data: DashboardSummary; className?: string }) {
  const delta = trendDelta(data.exposure_trend);
  const rate = recoveryRate(Number(data.recovered_value.amount), Number(data.exposure.amount));
  const open = `across ${data.open_cases} open ${data.open_cases === 1 ? 'case' : 'cases'}`;
  const DeltaIcon = delta?.up ? ArrowUpRight : ArrowDownRight;

  return (
    <div
      data-testid="exposure-hero"
      className={cn('hero-surface flex min-w-0 flex-col overflow-hidden rounded-2xl shadow-raised dark:ring-1 dark:ring-inset dark:ring-white/10', className)}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5 px-6 pt-5">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-hero-muted">
            <Link to="/risk" className={heroLink}>
              Exposure
            </Link>
          </h2>
          <p className="mt-1 text-5xl font-semibold tracking-[-0.035em]">
            <CompactMoney value={data.exposure} />
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-13 text-hero-muted">
            {delta && (
              <span className={cn('inline-flex items-center gap-1 font-semibold', delta.up ? 'text-hero-warn' : 'text-lime')}>
                <DeltaIcon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.4} />
                {delta.kind === 'pct' ? `${delta.amount}%` : compactInr(delta.amount)}
                <span className="sr-only">{delta.up ? ' increase' : ' decrease'}</span>
              </span>
            )}
            <span>{delta ? `since ${shortDate(data.exposure_trend[0].date)}, ${open}` : `A${open.slice(1)}`}</span>
          </p>
        </div>

        <div className="w-full sm:max-w-[17rem]">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-medium text-hero-muted">Recovered value</h3>
            <span className="text-xl font-semibold tracking-[-0.02em]">
              <CompactMoney value={data.recovered_value} />
            </span>
          </div>
          {rate != null && (
            <div role="img" aria-label={`Bar showing a ${rate}% recovery rate`} className="mt-2.5 flex h-2 gap-[3px]">
              {rate > 0 && <span className="rounded-full bg-lime" style={{ width: `${rate}%` }} />}
              <span className="flex-1 rounded-full bg-white/20" />
            </div>
          )}
          <p className="mt-2 flex flex-wrap items-center justify-between gap-x-3 text-13 text-hero-muted">
            {rate != null ? (
              <span>
                <span className="font-semibold text-hero-foreground">{rate}%</span> recovery rate
              </span>
            ) : (
              <span>No recovery data yet</span>
            )}
            <Link to="/risk?status=RECOVERED" className={cn(heroLink, 'font-medium text-hero-foreground')}>
              View recovered cases
            </Link>
          </p>
        </div>
      </div>

      {hasTrend(data.exposure_trend) ? (
        <ExposureTrendChart data={data.exposure_trend} />
      ) : (
        <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-1 px-6 py-6 text-center">
          <p className="text-sm font-medium">No trend data yet</p>
          <p className="text-13 text-hero-muted">Exposure history will appear once disruptions are tracked.</p>
        </div>
      )}
    </div>
  );
}
