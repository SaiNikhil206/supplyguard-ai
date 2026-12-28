import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Severity } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import type { CountDatum } from '@/lib/overviewStats';
import { SeverityLegend } from '../SeverityLegend';
import { SEVERITY_FILL } from './palette';

/** Donut of open cases by severity with a centre total, plus legend rows. */
export function SeverityDonut({ data }: { data: CountDatum<Severity>[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const slices = data.filter((d) => d.value > 0);
  const summary = `Open cases by severity: ${data.map((d) => `${d.value} ${d.label.toLowerCase()}`).join(', ')}; ${total} in total.`;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-x-7 gap-y-3 sm:flex-row md:flex-col lg:flex-row">
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Donut chart of open risk cases by severity" className="relative h-40 w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius={60}
              outerRadius={76}
              startAngle={90}
              endAngle={-270}
              paddingAngle={slices.length > 1 ? 5 : 0}
              cornerRadius={5}
              stroke="none"
              isAnimationActive={false}
            >
              {slices.map((d) => (
                <Cell key={d.key} fill={SEVERITY_FILL[d.key]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums leading-none">{total}</span>
          <span className="mt-1 text-xs text-muted">{total === 1 ? 'open case' : 'open cases'}</span>
        </div>
      </div>
      <SeverityLegend data={data} />
    </div>
  );
}
