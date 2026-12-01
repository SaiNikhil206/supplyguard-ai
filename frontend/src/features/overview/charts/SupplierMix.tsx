import { useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RiskLevel } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import { cn } from '@/lib/utils';
import type { CountDatum } from '@/lib/overviewStats';
import { CATEGORY_COLORS, SEVERITY_COLOR, axisTick, hsl } from './palette';

/** One stacked bar of suppliers by risk level, with counts in a legend. */
export function RiskLevelStack({ data }: { data: CountDatum<RiskLevel>[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const summary = `Suppliers by risk level: ${data.map((d) => `${d.value} ${d.label.toLowerCase()}`).join(', ')}; ${total} in total.`;
  return (
    <div>
      <p className="sr-only">{summary}</p>
      <div
        role="img"
        aria-label="Stacked bar of suppliers by risk level"
        className="flex h-6 w-full overflow-hidden rounded-full bg-surface-2"
      >
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <div
              key={d.key}
              title={`${d.label}: ${d.value}`}
              style={{ width: `${(d.value / total) * 100}%`, background: SEVERITY_COLOR[d.key] }}
            />
          ))}
      </div>
      <ul aria-hidden="true" className="mt-4 space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLOR[d.key] }} />
            <span className="text-muted">{d.label}</span>
            <span className="ml-auto font-semibold tabular-nums">{d.value}</span>
            <span className="w-10 text-right text-xs tabular-nums text-muted">
              {total > 0 ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type MixField = 'category' | 'country';

/** Suppliers grouped by category or country (region), switchable. */
export function SupplierMixChart({
  byCategory,
  byCountry,
}: {
  byCategory: CountDatum[];
  byCountry: CountDatum[];
}) {
  const [field, setField] = useState<MixField>('category');
  const data = field === 'category' ? byCategory : byCountry;
  const noun = field === 'category' ? 'category' : 'country';
  const summary = `Suppliers by ${noun}: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}.`;
  return (
    <div>
      <div role="group" aria-label="Group suppliers by" className="mb-3 inline-flex rounded-full bg-surface-2 p-0.5 text-xs">
        {(['category', 'country'] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={field === f}
            onClick={() => setField(f)}
            className={cn(
              'rounded-full px-3 py-1 font-medium capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
              field === f ? 'bg-card text-foreground shadow-sm' : 'text-muted hover:text-foreground',
            )}
          >
            {f === 'country' ? 'Region' : 'Category'}
          </button>
        ))}
      </div>
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label={`Bar chart of suppliers by ${noun}`} className="h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis type="category" dataKey="label" tick={axisTick} axisLine={false} tickLine={false} width={96} interval={0} />
            <Tooltip cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }} content={<ChartTooltip seriesLabel="Suppliers" />} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={14} isAnimationActive={false}>
              {data.map((d, i) => (
                <Cell key={d.key} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
