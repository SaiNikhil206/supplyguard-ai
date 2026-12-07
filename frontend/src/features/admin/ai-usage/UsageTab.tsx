import { useId, type ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, Coins, Gauge, IndianRupee, Zap } from 'lucide-react';
import { ChartCard, ChartTooltip } from '@/components/patterns';
import { EmptyState, Field, Input, KpiTile, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { GRID_FILL, fillSpan } from '@/features/admin/ui/gridFill';
import { AdminError } from '@/features/admin/ui/AdminError';
import { compactInr, shortDate } from '@/lib/format';
import { CAPABILITIES, CAPABILITY_COLOR, CAPABILITY_LABEL, type AiLimits, type AiUsageResponse } from './api';
import { CapabilityStateBadge } from './CapabilityState';
import { fmtCompact, fmtInr, fmtInt, fmtLatency, fmtPct, rangeError, type RangePreset } from './format';
import { useAiLimits, useAiUsage, useCapabilityStateMap } from './hooks';
import { effectiveCap } from './limits';

const hsl = (name: string) => `hsl(var(--${name}))`;
const axisTick = { fill: hsl('muted-text'), fontSize: 12 };

// 5 KPI tiles: 2 -> 3 -> 5 columns, short last row is spread (see gridFill).
const KPI_COLS = { base: 1, sm: 2, lg: 3, '2xl': 5 } as const;

export interface RangeState {
  preset: RangePreset;
  from: string;
  to: string;
}

const PRESETS: { id: RangePreset; label: string }[] = [
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: 'custom', label: 'Custom' },
];

function RangePicker({ value, onChange, onPreset }: { value: RangeState; onChange: (r: RangeState) => void; onPreset: (p: RangePreset) => void }) {
  const err = value.preset === 'custom' ? rangeError(value) : null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div role="group" aria-label="Date range" className="inline-flex rounded-lg bg-surface-2 p-1">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={value.preset === p.id}
            onClick={() => onPreset(p.id)}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-soft"
          >
            {p.label}
          </button>
        ))}
      </div>
      {value.preset === 'custom' && (
        <>
          <Field label="From date" error={err && value.from > value.to ? err : undefined}>
            <Input type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} />
          </Field>
          <Field label="To date" error={err && value.from <= value.to ? err : undefined}>
            <Input type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} />
          </Field>
        </>
      )}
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
        Daily tokens by capability from {data[0] ? shortDate(data[0].date) : 'n/a'} to {data.length ? shortDate(data[data.length - 1].date) : 'n/a'}.
      </p>
      <div role="img" aria-label="Stacked area chart of daily tokens by capability" className="h-72 w-full 2xl:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
            <YAxis tickFormatter={fmtCompact} tick={axisTick} axisLine={false} tickLine={false} width={48} domain={[0, 'auto']} />
            <Tooltip content={<ChartTooltip labelFormatter={shortDate} valueFormatter={(v) => fmtInt(v)} />} />
            <Legend verticalAlign="bottom" height={28} iconType="circle" />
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
      <div role="img" aria-label="Bar chart of cost by capability" className="h-72 w-full 2xl:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={hsl('border')} strokeOpacity={0.5} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={compactInr} tick={axisTick} axisLine={false} tickLine={false} width={56} domain={[0, 'auto']} />
            <Tooltip cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }} content={<ChartTooltip valueFormatter={fmtInr} seriesLabel="Cost" />} />
            <Bar dataKey="cost_inr" radius={[8, 8, 0, 0]} maxBarSize={56} isAnimationActive={false}>
              {data.map((c) => (
                <Cell key={c.capability} fill={CAPABILITY_COLOR[c.capability]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function RunsChart({ data }: { data: AiUsageResponse['by_capability'] }) {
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
            <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} tickFormatter={fmtCompact} tick={axisTick} axisLine={false} tickLine={false} width={44} domain={[0, 'auto']} />
            <Tooltip cursor={{ fill: hsl('surface-2'), fillOpacity: 0.6 }} content={<ChartTooltip valueFormatter={fmtInt} />} />
            <Legend verticalAlign="bottom" height={28} iconType="circle" />
            <Bar dataKey="successful" name="Successful" stackId="runs" fill="hsl(var(--primary))" maxBarSize={56} isAnimationActive={false} />
            <Bar dataKey="blocked" name="Blocked" stackId="runs" fill="#e11d48" radius={[8, 8, 0, 0]} maxBarSize={56} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

export function UsageTab({ range, onRange, onPreset }: { range: RangeState; onRange: (r: RangeState) => void; onPreset: (p: RangePreset) => void }) {
  const invalid = rangeError(range);
  const usage = useAiUsage(invalid ? null : range.from, invalid ? null : range.to);
  const limits = useAiLimits();
  const states = useCapabilityStateMap();

  const picker = <RangePicker value={range} onChange={onRange} onPreset={onPreset} />;

  if (invalid) {
    return (
      <div className="space-y-6">
        {picker}
        <p role="status" className="text-sm text-muted">
          Choose a valid date range to see usage.
        </p>
      </div>
    );
  }
  if (usage.isError) {
    return (
      <div className="space-y-6">
        {picker}
        <AdminError error={usage.error} refetch={usage.refetch} forbidden="Only admins can view AI usage." />
      </div>
    );
  }
  const d = usage.data;
  const loading = usage.isLoading || !d;
  const pctOfCap = d && limits.data ? (d.month_to_date.tokens / monthlyCapTotal(limits.data)) * 100 : null;

  const kpis: { label: string; value: string; icon: ReactNode; hint?: string; loading?: boolean }[] = [
    { label: 'Credits used', icon: <Coins />, value: d ? fmtInt(d.totals.credits_used) : '', hint: '1 credit = 1,000 tokens' },
    { label: 'Tokens', icon: <Zap />, value: d ? fmtCompact(d.totals.tokens) : '', hint: d ? `${fmtInt(d.totals.tokens)} in total` : undefined },
    { label: 'AI runs', icon: <Activity />, value: d ? fmtInt(d.totals.runs) : '', hint: d ? `${fmtInt(d.totals.blocked_runs)} blocked` : undefined },
    { label: 'Cost this period', icon: <IndianRupee />, value: d ? fmtInr(d.totals.cost_inr) : '', hint: 'INR, selected period' },
    { label: 'Monthly cap used', icon: <Gauge />, value: pctOfCap === null ? '—' : fmtPct(pctOfCap), hint: 'Month to date, all capabilities', loading: loading || limits.isLoading },
  ];

  return (
    <div className="space-y-6">
      {picker}
      {d && d.totals.runs === 0 ? (
        <EmptyState title="No AI usage in this period" description="Pick a longer range, or run an analysis to see usage here." />
      ) : (
        <>
          <section aria-label="Usage summary" data-testid="usage-kpis" className={GRID_FILL}>
            {kpis.map((k, i) => (
              <div key={k.label} className={`${fillSpan(i, kpis.length, KPI_COLS)} flex`}>
                <KpiTile className="w-full" label={k.label} loading={k.loading ?? loading} icon={k.icon} value={k.value} hint={k.hint} />
              </div>
            ))}
          </section>

          <div data-testid="usage-charts" className="grid grid-cols-1 gap-4 xl:grid-cols-3 2xl:grid-cols-12">
            <ChartCard title="Daily tokens by capability" description="Stacked per day" className="xl:col-span-3 2xl:col-span-12">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-xl" /></div> : <TokensChart data={d.days} />}
            </ChartCard>
            <ChartCard title="Cost by capability" description="Selected period, INR" className="xl:col-span-1 2xl:col-span-5">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-xl" /></div> : <CostChart data={d.by_capability} />}
            </ChartCard>
            <ChartCard title="Runs by capability" description="Successful vs blocked" className="xl:col-span-2 2xl:col-span-7">
              {loading ? <div data-testid="chart-skeleton"><Skeleton className="h-72 w-full rounded-xl" /></div> : <RunsChart data={d.by_capability} />}
            </ChartCard>
          </div>

          <ChartCard title="Capability detail" description="Runs, tokens, latency and cost for the selected period">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Capability</TH>
                    <TH>State</TH>
                    <TH className="text-right">Runs</TH>
                    <TH className="text-right">Tokens in</TH>
                    <TH className="text-right">Tokens out</TH>
                    <TH className="text-right">Avg latency</TH>
                    <TH className="text-right">Cost</TH>
                    <TH className="text-right">Blocked runs</TH>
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
                            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: CAPABILITY_COLOR[c.capability] }} />
                            {c.label}
                          </span>
                        </TD>
                        <TD>{states?.[c.capability] ? <CapabilityStateBadge state={states[c.capability].state} /> : <span className="text-muted">-</span>}</TD>
                        <TD className="text-right tabular-nums">{fmtInt(c.runs)}</TD>
                        <TD className="text-right tabular-nums">{fmtInt(c.tokens_in)}</TD>
                        <TD className="text-right tabular-nums">{fmtInt(c.tokens_out)}</TD>
                        <TD className="text-right tabular-nums">{fmtLatency(c.avg_latency_ms)}</TD>
                        <TD className="text-right tabular-nums">{fmtInr(c.cost_inr)}</TD>
                        <TD className="text-right tabular-nums">{fmtInt(c.blocked_runs)}</TD>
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
