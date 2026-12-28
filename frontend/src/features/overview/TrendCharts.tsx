import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@/api/types';
import { ChartTooltip } from '@/components/patterns';
import { chartTheme } from '@/lib/chartTheme';
import { compactMoney, shortDate } from '@/lib/format';
import { totalOf } from './format';

const LINE = 'hsl(var(--hero-line))';
const heroTick = { fill: 'hsl(var(--hero-muted))', fontSize: 12 };
/** Every day has a faint full-height track, so the rhythm stays visible around few bars. */
const HERO_TRACK = { fill: 'hsl(var(--hero-foreground))', fillOpacity: 0.06, radius: 3 };
const CASES_TRACK = { fill: 'hsl(var(--surface-2))', fillOpacity: 1, radius: 3 };
/** Recharts draws no track for a bar of zero height, so a day with nothing gets an invisible one. */
const NO_HEIGHT = 0.01;
/** Fewer days, wider bars. */
const barSize = (days: number) => (days <= 7 ? 56 : days <= 14 ? 36 : 28);

/** Screen-reader text alternative: the total and the highest day. */
function summarize(data: TrendPoint[], label: string, fmt: (n: number) => string): string {
  const top = data.reduce((best, p) => (p.value > best.value ? p : best), data[0]);
  return `${label}: total ${fmt(totalOf(data))} in the last ${data.length} days; highest ${fmt(top.value)} on ${shortDate(top.date)}.`;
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
  fill?: string;
}

/** The first and last labels are anchored inwards, so they are never clipped. */
function DateTick({ x = 0, y = 0, index = 0, visibleTicksCount = 0, payload, fill }: DateTickProps) {
  const first = index === 0;
  const last = index === visibleTicksCount - 1;
  return (
    <text x={Number(x) + (first ? -4 : last ? 4 : 0)} y={Number(y) + 10} textAnchor={first ? 'start' : last ? 'end' : 'middle'} fill={fill} fontSize={12}>
      {payload ? shortDate(payload.value) : ''}
    </text>
  );
}

interface TopLabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  index?: number;
}

/** The amount above one bar only, so the bars have a scale without hovering. Anchored inwards at both ends. */
function topLabel(top: number, count: number, text: string) {
  return function TopLabel({ x = 0, y = 0, width = 0, index }: TopLabelProps) {
    if (index !== top) return null;
    const first = index === 0;
    const last = index === count - 1;
    return (
      <text
        x={Number(x) + (first ? 0 : last ? Number(width) : Number(width) / 2)}
        y={Number(y) - 6}
        textAnchor={first ? 'start' : last ? 'end' : 'middle'}
        fill="hsl(var(--hero-foreground))"
        fontSize={12}
        fontWeight={600}
      >
        {text}
      </text>
    );
  };
}

/** New exposure per day on the navy surface: one bar per day. */
export function ExposureTrendChart({ data, currency }: { data: TrendPoint[]; currency: string }) {
  const money = (n: number) => compactMoney(n, currency);
  const top = data.reduce((best, p, i) => (p.value > data[best].value ? i : best), 0);
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summarize(data, 'New exposure per day', money)}</p>
      <div role="img" aria-label="Bar chart of new exposure per day" className="relative mt-2 min-h-28 w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 22, right: 24, left: 24, bottom: 4 }} barCategoryGap="22%">
              {/* No rounding of the scale: the tallest bar fills its track, so its amount sits above it. */}
              <YAxis hide domain={[0, 'dataMax']} />
              <XAxis dataKey="date" ticks={spread(data, data.length > 14 ? 5 : 4)} interval={0} tick={<DateTick fill={heroTick.fill} />} axisLine={false} tickLine={false} height={24} />
              <Tooltip
                cursor={{ fill: 'hsl(var(--hero-foreground))', fillOpacity: 0.1 }}
                content={<ChartTooltip labelFormatter={shortDate} valueFormatter={money} seriesLabel="New exposure" />}
              />
              <Bar dataKey="value" fill={LINE} radius={[3, 3, 0, 0]} background={HERO_TRACK} maxBarSize={barSize(data.length)} minPointSize={NO_HEIGHT} activeBar={{ fillOpacity: 1 }} isAnimationActive={false}>
                {data.map((p) => (
                  <Cell key={p.date} fillOpacity={0.8} />
                ))}
                <LabelList dataKey="value" content={topLabel(top, data.length, money(data[top].value))} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/** New cases per day: one hue, the latest day solid. */
export function CasesTrendChart({ data }: { data: TrendPoint[] }) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summarize(data, 'New risk cases per day', String)}</p>
      <div role="img" aria-label="Bar chart of new risk cases per day" className="relative min-h-44 w-full flex-1">
        <div className="absolute inset-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} barCategoryGap="22%">
              <XAxis dataKey="date" ticks={spread(data, 3)} interval={0} tick={<DateTick fill={chartTheme.axisTick.fill} />} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} domain={[0, 'dataMax']} tick={chartTheme.axisTick} axisLine={false} tickLine={false} width={24} />
              <Tooltip cursor={{ fill: chartTheme.cursor.fill, fillOpacity: 0.6 }} content={<ChartTooltip labelFormatter={shortDate} seriesLabel="New cases" />} />
              <Bar dataKey="value" fill={chartTheme.primary} radius={[3, 3, 0, 0]} background={CASES_TRACK} maxBarSize={barSize(data.length)} minPointSize={NO_HEIGHT} activeBar={{ fillOpacity: 1 }} isAnimationActive={false}>
                {data.map((p, i) => (
                  <Cell key={p.date} fillOpacity={i === data.length - 1 ? 1 : 0.45} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
