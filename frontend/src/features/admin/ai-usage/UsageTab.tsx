import { StatStrip } from '@/components/patterns/StatStrip';
import { useId, type ReactNode } from 'react';
import { BarList } from '@/components/patterns/BarList';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Coins, Gauge, Receipt, Zap } from 'lucide-react';
import { ChartCard, ChartTooltip } from '@/components/patterns';
import { Button, EmptyState, Field, Input, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { AdminError } from '@/features/admin/ui/AdminError';
import { shortDate } from '@/lib/format';
import { useIsNarrow } from '@/lib/useMediaQuery';
import { CAPABILITIES, CAPABILITY_COLOR, CAPABILITY_LABEL, type AiLimits, type AiUsageResponse } from './api';
import { CapabilityStateBadge } from './CapabilityState';
import { fmtCompact, fmtInr, fmtInt, fmtLatency, fmtPct, rangeError, type RangePreset } from './format';
import { useAiLimits, useAiUsage, useCapabilityStateMap } from './hooks';
import { effectiveCap } from './limits';

const hsl = (name: string) => `hsl(var(--${name}))`;
const axisTick = { fill: hsl('muted-text'), fontSize: 12 };
const axisName = (value: string) => ({ value, angle: -90, position: 'insideLeft' as const, style: { ...axisTick, textAnchor: 'middle' as const } });

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-13 text-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

export interface RangeState {
  preset: RangePreset;
  from: string;
  to: string;
}

/** The two date fields of a custom range; the preset switch sits in the tab row. */
function CustomRange({ value, onChange }: { value: RangeState; onChange: (r: RangeState) => void }) {
  const err = rangeError(value);
  return (
    <div className="flex flex-wrap items-start gap-3">
          <Field label="From date" error={err && value.from > value.to ? err : undefined}>
            <Input type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          </Field>
          <Field label="To date" error={err && value.from <= value.to ? err : undefined}>
            <Input type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
          </Field>
    </div>
  );
}

function monthlyCapTotal(limits: AiLimits): number {
  return CAPABILITIES.reduce((s, c) => s + effectiveCap(limits, c, 'monthly_token_cap').value, 0);
}

export function TokensChart({ data }: { data: AiUsageResponse['days'] }) {
  const gid = useId().replace(/:/g, '');
  const rows = data.map((d) => ({ date: d.date, ...d.tokens }));
  return (
    <>
      <p className="sr-only">
        Daily tokens by capability from {data[0] ? shortDate(data[0].date) : 'no date'} to {data.length ? shortDate(data[data.length - 1].date) : 'no date'}.
      </p>
      <div role="img" aria-label="Stacked area chart of daily tokens by capability" className="h-72 w-full 2xl:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
            <defs>
              {CAPABILITIES.map((c) => (
                <linearGradient key={c} id={`${gid}-${c}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CAPABILITY_COLOR[c]} stopOpacity={0.55} />
                  <stop offset="100%" stopColor={CAPABILITY_COLOR[c]} stopOpacity={0.08} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid stroke={hsl('border')} strokeOpacity={0.5} vertical={false} />
            <XAxis dataKey="date" tickFormatter={shortDate} tick={axisTick} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tickFormatter={fmtCompact} tick={axisTick} axisLine={false} tickLine={false} width={64} domain={[0, 'auto']} label={axisName('Tokens')} />
            <Tooltip content={<ChartTooltip labelFormatter={shortDate} valueFormatter={(v) => fmtInt(v)} />} />
                        {CAPABILITIES.map((c) => (
              <Area
                key={c}
                type="monotone"
                stackId="tokens"
                isAnimationActive={false}
                dataKey={c}
                name={CAPABILITY_LABEL[c]}
                stroke={CAPABILITY_COLOR[c]}
                strokeWidth={2}
                fill={`url(#${gid}-${c})`}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function CostChart({ data }: { data: AiUsageResponse['by_capability'] }) {
  return (
    <>
      <p className="sr-only">
        Cost by capability: {data.map((c) => `${c.label} ${fmtInr(c.cost_inr)}`).join('; ')}.
      </p>
      <div role="img" aria-label="Bar chart of cost by capability" className="h-full">
        <BarList aria-label="Cost by capability" items={data.map((c) => ({ id: c.capability, label: c.label, value: c.cost_inr, display: fmtInr(c.cost_inr) }))} />
      </div>
    </>
  );
}

function RunsChart({ data }: { data: AiUsageResponse['by_capability'] }) {
  const narrow = useIsNarrow();
  const rows = data.map((c) => ({ label: c.label, successful: c.runs - c.blocked_runs, blocked: c.blocked_runs }));
  return (
    <>
      <p className="sr-only">
        Runs by capability: {data.map((c) => `${c.label} ${fmtInt(c.runs - c.blocked_runs)} successful, ${fmtInt(c.blocked_runs)} blocked`).join('; ')}.
      </p>
      <div role="img" aria-label="Stacked bar chart of runs per capability, successful and blocked" className="h-72 w-full 2xl:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={hsl('border')} strokeOpacity={0.5} vertical={false} />
            {/* A phone has room for the first word of each capability only. */}
            <XAxis dataKey="label" interval={0} tickFormatter={narrow ? (l: string) => l.split(' ')[0] : undefined} tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tickFormatter={fmtCompact} tick={axisTick} axisLine={false} tickLine={false} width={56} domain={[0, 'auto']} label={axisName('Runs')} />
            <Tooltip cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }} content={<ChartTooltip valueFormatter={fmtInt} />} />
                        <Bar dataKey="successful" name="Successful" stackId="runs" fill="hsl(var(--primary))" maxBarSize={56} isAnimationActive={false} />
            <Bar dataKey="blocked" name="Blocked" stackId="runs" fill="hsl(var(--danger-fill))" radius={[8, 8, 0, 0]} maxBarSize={56} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

export function UsageTab({ range, onRange }: { range: RangeState; onRange: (r: RangeState) => void }) {
  const invalid = rangeError(range);
  const usage = useAiUsage(invalid ? null : range.from, invalid ? null : range.to);
  const limits = useAiLimits();
  const states = useCapabilityStateMap();

  const picker = range.preset === 'custom' ? <CustomRange value={range} onChange={onRange} /> : null;

  if (invalid) {
    return (
      <div className="space-y-5">
        {picker}
        <p role="status" className="text-sm text-muted">
          Choose a valid date range to see usage.
        </p>
      </div>
    );
  }
  if (usage.isError) {
    return (
      <div className="space-y-5">
        {picker}
        <AdminError error={usage.error} refetch={usage.refetch} forbidden="Only admins can view AI usage." />
      </div>
    );
  }
  const d = usage.data;
  const loading = usage.isLoading || !d;
  const pctOfCap = d && limits.data ? (d.month_to_date.tokens / monthlyCapTotal(limits.data)) * 100 : null;

  const kpis: { label: string; value: string; icon: ReactNode; hint?: string }[] = [
    { label: 'Credits used', icon: <Coins />, value: d ? fmtInt(d.totals.credits_used) : '', hint: '1 credit = 1,000 tokens' },
    { label: 'Tokens', icon: <Zap />, value: d ? fmtCompact(d.totals.tokens) : '', hint: d ? `${fmtInt(d.totals.tokens)} in total` : undefined },
    { label: 'AI runs', icon: <Activity />, value: d ? fmtInt(d.totals.runs) : '', hint: d ? `${fmtInt(d.totals.blocked_runs)} blocked` : undefined },
    { label: 'Cost this period', icon: <Receipt />, value: d ? fmtInr(d.totals.cost_inr) : '', hint: 'Selected period' },
    { label: 'Monthly cap used', icon: <Gauge />, value: !limits.data ? 'Not available' : pctOfCap === null || !Number.isFinite(pctOfCap) ? 'No cap set' : fmtPct(pctOfCap), hint: 'Month to date, all capabilities' },
  ];

  return (
    <div className="space-y-5">
      {picker}
      {d && d.totals.runs === 0 ? (
        <EmptyState icon={<Activity />} title="No AI usage in this period" description="Pick a longer range, or run an analysis to see usage here." action={range.preset === 'custom' ? undefined : <Button variant="secondary" size="sm" onClick={() => onRange({ ...range, preset: 'custom' })}>Choose dates</Button>} />
      ) : (
        <>
          <section aria-label="Usage summary" data-testid="usage-kpis">
            <StatStrip
              loading={loading || limits.isLoading ? kpis.length : undefined}
              items={kpis}
            />
          </section>

          <div data-testid="usage-charts" className="grid grid-cols-1 gap-4 xl:grid-cols-3 2xl:grid-cols-12">
            <ChartCard title="Daily tokens by capability" description="Tokens per day, stacked" legend={<Legend items={CAPABILITIES.map((c) => ({ label: CAPABILITY_LABEL[c], color: CAPABILITY_COLOR[c] }))} />} className="min-w-0 xl:col-span-3 2xl:col-span-12">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-md" /></div> : <TokensChart data={d.days} />}
            </ChartCard>
            <ChartCard title="Cost by capability" description="Selected period, in rupees" className="flex min-w-0 flex-col [&>div:last-child]:flex-1 xl:col-span-1 2xl:col-span-5">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-md" /></div> : <CostChart data={d.by_capability} />}
            </ChartCard>
            <ChartCard title="Runs by capability" description="Successful and blocked runs" legend={<Legend items={[{ label: 'Successful', color: hsl('primary') }, { label: 'Blocked', color: hsl('danger-fill') }]} />} className="min-w-0 xl:col-span-2 2xl:col-span-7">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-md" /></div> : <RunsChart data={d.by_capability} />}
            </ChartCard>
          </div>

          <ChartCard title="Capability detail" description="Runs, tokens, latency and cost for the selected period">
            <div>
              <Table density="compact" stickyHeader maxHeight="28rem" aria-label="Capability detail">
                <THead>
                  <TR>
                    <TH>Capability</TH>
                    <TH>State</TH>
                    <TH numeric>Runs</TH>
                    <TH numeric>Tokens in</TH>
                    <TH numeric>Tokens out</TH>
                    <TH numeric>Avg latency</TH>
                    <TH numeric>Cost</TH>
                    <TH numeric>Blocked runs</TH>
                  </TR>
                </THead>
                <TBody>
                  {loading ? (
                    <TR>
                      <TD colSpan={8}>
                        <Skeleton className="h-6 w-full" />
                      </TD>
                    </TR>
                  ) : (
                    d.by_capability.map((c) => (
                      <TR key={c.capability}>
                        <TD>
                          <span className="inline-flex items-center gap-2 font-medium">
                            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: CAPABILITY_COLOR[c.capability] }} />
                            {c.label}
                          </span>
                        </TD>
                        <TD>{states?.[c.capability] ? <CapabilityStateBadge state={states[c.capability].state} /> : <span className="text-muted">-</span>}</TD>
                        <TD numeric>{fmtInt(c.runs)}</TD>
                        <TD numeric>{fmtInt(c.tokens_in)}</TD>
                        <TD numeric>{fmtInt(c.tokens_out)}</TD>
                        <TD numeric>{fmtLatency(c.avg_latency_ms)}</TD>
                        <TD numeric>{fmtInr(c.cost_inr)}</TD>
                        <TD numeric>{fmtInt(c.blocked_runs)}</TD>
                      </TR>
                    ))
                  )}
                </TBody>
              </Table>
            </div>
          </ChartCard>
        </>
      )}
      {usage.isFetching && !usage.isLoading && <span className="sr-only" role="status">Refreshing usage</span>}
    </div>
  );
}
