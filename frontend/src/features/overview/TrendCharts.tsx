import { useId } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import { chartTheme } from '@/lib/chartTheme';
import { compactInr, shortDate } from '@/lib/format';

const LINE = 'hsl(var(--hero-line))';
const heroTick = { fill: 'hsl(var(--hero-muted))', fontSize: 12 };

/** Screen-reader text alternative: latest value and min-max over the period. */
function summarize(data: TrendPoint[], label: string, fmt: (n: number) => string): string {
  if (data.length === 0) return `No ${label} data.`;
  const values = data.map((p) => p.value);
  const last = data[data.length - 1];
  return `${label}: latest ${fmt(last.value)} on ${shortDate(last.date)}; range ${fmt(Math.min(...values))} to ${fmt(Math.max(...values))} from ${shortDate(data[0].date)} to ${shortDate(last.date)}.`;
}

/** Three round grid lines below the highest value (₹44L -> 15L, 30L, 45L). */
function threeTicks(data: TrendPoint[]): number[] {
  const third = Math.max(...data.map((p) => p.value), 1) / 3;
  const unit = 10 ** Math.floor(Math.log10(third));
  const step = ([8, 6, 5, 4, 3, 2.5, 2, 1.5, 1].find((m) => m * unit <= third * 1.05) ?? 1) * unit;
  return [step, step * 2, step * 3];
}

/** A y label inside the plot, sitting just above its grid line. */
function ValueTick({ y = 0, payload }: { y?: number | string; payload?: { value: number } }) {
  return (
    <text x={20} y={Number(y) - 4} textAnchor="start" {...heroTick}>
      {payload ? compactInr(payload.value) : ''}
    </text>
  );
}

/** `n` evenly spaced dates, first and last included. */
function spread(data: TrendPoint[], n: number): string[] {
  const count = Math.min(n, data.length);
  return Array.from({ length: count }, (_, i) => data[Math.floor((i * (data.length - 1)) / Math.max(count - 1, 1))].date);
}

interface DateTickProps {
  x?: number | string;
  y?: number | string;
  index?: number;
  visibleTicksCount?: number;
  payload?: { value: string };
}

/** First and last labels are pulled inwards, so an edge-to-edge chart never clips them. */
function DateTick({ x = 0, y = 0, index = 0, visibleTicksCount = 0, payload }: DateTickProps) {
  const first = index === 0;
  const last = index === visibleTicksCount - 1;
  return (
    <text x={Number(x) + (first ? 12 : last ? -12 : 0)} y={Number(y) + 10} textAnchor={first ? 'start' : last ? 'end' : 'middle'} {...heroTick}>
      {payload ? shortDate(payload.value) : ''}
    </text>
  );
}

/** Exposure over time on the navy surface: light line, soft fill, labels inside, edge to edge. */
export function ExposureTrendChart({ data }: { data: TrendPoint[] }) {
  const gid = `exp${useId().replace(/:/g, '')}`;
  const yTicks = threeTicks(data);
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summarize(data, 'Exposure', compactInr)}</p>
      <div role="img" aria-label="Area chart of exposure over time" className="relative mt-3 min-h-36 w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 16, right: 0, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={LINE} stopOpacity={0.34} />
                  <stop offset="100%" stopColor={LINE} stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(var(--hero-foreground))" strokeOpacity={0.1} vertical={false} horizontalValues={yTicks} />
              <XAxis dataKey="date" ticks={spread(data, 5)} interval={0} tick={<DateTick />} axisLine={false} tickLine={false} height={24} />
              <YAxis mirror domain={[0, (max: number) => Math.max(max * 1.1, yTicks[2] * 1.07)]} ticks={yTicks} tick={<ValueTick />} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ stroke: LINE, strokeOpacity: 0.5 }}
                content={<ChartTooltip labelFormatter={shortDate} valueFormatter={compactInr} seriesLabel="Exposure" />}
              />
              <Area type="monotone" dataKey="value" stroke={LINE} strokeWidth={2} fill={`url(#${gid})`} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/** Open cases per day: one hue, the latest day solid. */
export function CasesTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summarize(data, 'Open risk cases', String)}</p>
      <div role="img" aria-label="Bar chart of open risk cases over time" className="relative min-h-44 w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 14, left: 0, bottom: 0 }} barCategoryGap={3}>
              <CartesianGrid stroke={chartTheme.grid} strokeOpacity={0.7} vertical={false} />
              <XAxis dataKey="date" ticks={spread(data, 3)} interval={0} tickFormatter={shortDate} tick={chartTheme.axisTick} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} domain={[0, 'dataMax']} tick={chartTheme.axisTick} axisLine={false} tickLine={false} width={24} />
              <Tooltip cursor={{ fill: chartTheme.cursor.fill, fillOpacity: 0.6 }} content={<ChartTooltip labelFormatter={shortDate} seriesLabel="Cases" />} />
              <Bar dataKey="value" fill={chartTheme.primary} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false}>
                {data.map((p, i) => (
                  <Cell key={p.date} fillOpacity={i === data.length - 1 ? 1 : 0.35} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
