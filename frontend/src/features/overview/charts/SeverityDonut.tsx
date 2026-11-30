import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { Severity } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import type { CountDatum } from '@/lib/overviewStats';
import { SEVERITY_COLOR } from './palette';

/** Donut of open cases by severity with a centre total and a legend that doubles as the text alternative. */
export function SeverityDonut({ data }: { data: CountDatum<Severity>[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const summary = `Open cases by severity: ${data.map((d) => `${d.value} ${d.label.toLowerCase()}`).join(', ')}; ${total} in total.`;
  return (
    <div>
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Donut chart of open risk cases by severity" className="relative h-48 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={total > 0 ? 3 : 0}
              cornerRadius={6}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.key} fill={SEVERITY_COLOR[d.key]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{total}</span>
          <span className="text-xs text-muted">open cases</span>
        </div>
      </div>
      <ul aria-hidden="true" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {data.map((d) => (
          <li key={d.key} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLOR[d.key] }} />
            <span className="text-muted">{d.label}</span>
            <span className="ml-auto font-semibold tabular-nums">{d.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
