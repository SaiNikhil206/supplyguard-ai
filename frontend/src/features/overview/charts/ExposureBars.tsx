import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartTooltip } from '@/components/patterns';
import { compactInr } from '@/lib/format';
import type { SupplierExposure } from '@/lib/overviewStats';
import { CATEGORY_COLORS, axisTick, hsl } from './palette';

/** Top suppliers by open-case exposure (horizontal bars). */
export function ExposureBars({ data }: { data: SupplierExposure[] }) {
  const summary = `Top suppliers by exposure: ${data.map((d) => `${d.name} ${compactInr(d.exposure)}`).join(', ')}.`;
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Bar chart of top suppliers by exposure" className="min-h-56 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
            <XAxis type="number" tickFormatter={compactInr} tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis
              type="category"
              dataKey="name"
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              width={110}
              interval={0}
              tickFormatter={(v: string) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)}
            />
            <Tooltip
              cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }}
              content={<ChartTooltip valueFormatter={compactInr} seriesLabel="Exposure" />}
            />
            <Bar dataKey="exposure" radius={[0, 8, 8, 0]} barSize={16} isAnimationActive={false}>
              {data.map((d, i) => (
                <Cell key={d.supplierId} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
