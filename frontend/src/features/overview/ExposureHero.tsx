import { Link } from 'react-router-dom';
import type { DashboardSummary } from '@/api/types';
import { compactMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ExposureTrendChart } from './TrendCharts';
import { hasTrend, totalOf, trendWindow } from './format';
import { CompactMoney } from './money';
import { recoveryRate } from '@/lib/overviewStats';

const heroLink =
  'inline-flex min-h-6 items-center rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white coarse:inline-flex coarse:min-h-11 coarse:items-center';

/** The one strong moment on the page: value at risk, what was recovered and the exposure trend. */
export function ExposureHero({ data, className }: { data: DashboardSummary; className?: string }) {
  const series = trendWindow(data.exposure_trend ?? []);
  const total = hasTrend(series) ? totalOf(series) : 0;
  const rate = recoveryRate(Number(data.recovered_value.amount), Number(data.exposure.amount));
  const open = `across ${data.open_cases} open ${data.open_cases === 1 ? 'case' : 'cases'}`;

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
          <p className="mt-1.5 text-13 text-hero-muted">{open}</p>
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
            <Link to="/risk?status=RECOVERED" className={cn(heroLink, '-my-1 inline-block py-1 font-medium text-hero-foreground')}>
              View recovered cases
            </Link>
          </p>
        </div>
      </div>

      {total > 0 ? (
        <>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-4 px-6 text-13 text-hero-muted">
            <h3 className="font-medium">New exposure per day</h3>
            <p>
              <span className="font-semibold text-hero-foreground">{compactMoney(total, data.exposure.currency)}</span> in the last {series.length} days
            </p>
          </div>
          <ExposureTrendChart data={series} currency={data.exposure.currency} />
        </>
      ) : (
        <div className="flex min-h-36 flex-1 flex-col items-center justify-center gap-1 px-6 py-6 text-center">
          <p className="text-sm font-medium">{hasTrend(series) ? `No new exposure in the last ${series.length} days` : 'No trend data yet'}</p>
          {!hasTrend(series) && <p className="text-13 text-hero-muted">Exposure history will appear once disruptions are tracked.</p>}
        </div>
      )}
    </div>
  );
}
