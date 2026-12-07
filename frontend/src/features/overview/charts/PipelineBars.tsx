import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RiskCaseState } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import type { CountDatum } from '@/lib/overviewStats';
import { STATE_COLOR, axisTick, hsl } from './palette';

/** Horizontal funnel: how many cases sit in each lifecycle state. */
export function PipelineBars({ data }: { data: CountDatum<RiskCaseState>[] }) {
  const summary = `Risk cases by status: ${data.map((d) => `${d.label} ${d.value}`).join(', ')}.`;
  const height = Math.max(220, data.length * 34 + 16);
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Bar chart of risk cases by status" className="w-full flex-1" style={{ minHeight: height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 28, left: 0, bottom: 0 }}>
            <XAxis type="number" hide allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="label"
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={128}
              interval={0}
            />
            <Tooltip cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }} content={<ChartTooltip seriesLabel="Cases" />} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={18} background={{ fill: hsl('surface-2'), radius: 8 }} isAnimationActive={false}>
              {data.map((d) => (
                <Cell key={d.key} fill={STATE_COLOR[d.key]} />
              ))}
              <LabelList dataKey="value" position="right" fill={hsl('foreground')} fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
