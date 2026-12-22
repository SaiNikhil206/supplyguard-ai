import { StatStrip } from '@/components/patterns/StatStrip';
import { CalendarDays, Coins, Download, Receipt, TrendingUp } from 'lucide-react';
import { ChartCard } from '@/components/patterns';
import {
  Badge,
  Button,
  EmptyState,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TR,
} from '@/components/ui';
import { AdminError } from '@/features/admin/ui/AdminError';
import { fmtDay, fmtInr, fmtInrExact, fmtInt, fmtPct } from './format';
import { useBilling } from './hooks';

/** SVG progress ring: credits used vs included. Turns amber at 80 % and red at 100 %. */
export function ProgressRing({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = value >= 100 ? 'hsl(var(--danger-fill))' : value >= 80 ? 'hsl(var(--warning-fill))' : 'hsl(var(--primary))';
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="relative h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="hsl(var(--surface-2))" strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          className="transition-all duration-500 motion-reduce:transition-none"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-semibold tabular-nums">{fmtPct(value)}</span>
        <span className="text-xs text-muted">used</span>
      </div>
    </div>
  );
}

export function BillingTab() {
  const q = useBilling();
  if (q.isError) return <AdminError error={q.error} refetch={q.refetch} forbidden="Only admins can view billing." />;
  const b = q.data;
  const loading = q.isLoading || !b;
  const usedPct = b ? (b.credits_used / b.plan.included_credits) * 100 : 0;

  const pending = (value: string | undefined) => (loading || value === undefined ? <Skeleton className="h-7 w-20" /> : value);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard title="Credits this period" description={b ? `${fmtDay(b.period.start)} to ${fmtDay(b.period.end)}` : undefined}>
          {loading ? (
            <div data-testid="billing-skeleton">
              <Skeleton className="mx-auto h-36 w-36 rounded-full" />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              <ProgressRing value={usedPct} label="Credits used versus included" />
              <dl className="space-y-1 text-sm">
                <div>
                  <dt className="text-xs text-muted">Used</dt>
                  <dd className="font-semibold tabular-nums">{fmtInt(b.credits_used)} credits</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Included in plan</dt>
                  <dd className="font-semibold tabular-nums">{fmtInt(b.plan.included_credits)} credits</dd>
                </div>
              </dl>
            </div>
          )}
        </ChartCard>

        <div className="grid content-start gap-5 lg:col-span-2">
          <StatStrip
            items={[
              { label: 'Plan', value: pending(b?.plan.name), icon: <Receipt />, hint: b ? `${fmtInr(b.plan.monthly_fee_inr)} per month` : undefined },
              { label: 'Credit balance', value: pending(b && fmtInt(b.credit_balance)), icon: <Coins />, hint: 'Included plus prepaid top-ups, left this period' },
            ]}
          />
          <StatStrip
            items={[
              { label: 'Billing period', value: pending(b && fmtDay(b.period.start)), icon: <CalendarDays />, hint: b ? `to ${fmtDay(b.period.end)}` : undefined },
              {
                label: 'Projected month-end spend',
                value: pending(b && fmtInr(b.projected_month_end_spend_inr)),
                icon: <TrendingUp />,
                hint: b ? `Overage rate ${fmtInrExact(b.plan.overage_rate_inr_per_credit)} per credit` : undefined,
              },
            ]}
          />
        </div>
      </div>

      <ChartCard title="Invoices" description="Last five billing periods">
        <div className="overflow-x-auto">
          <Table>
            <THead>
              <TR>
                <TH>Period</TH>
                <TH className="text-right">Credits</TH>
                <TH className="text-right">Amount</TH>
                <TH>Status</TH>
                <TH className="text-right">
                  <span className="sr-only">Download</span>
                </TH>
              </TR>
            </THead>
            <TBody>
              {loading ? (
                <TR>
                  <TD colSpan={5}>
                    <Skeleton className="h-6 w-full" />
                  </TD>
                </TR>
              ) : b.invoices.length === 0 ? (
                <TR>
                  <TD colSpan={5}>
                    <EmptyState title="No invoices yet" description="Invoices appear after the first billing period closes." />
                  </TD>
                </TR>
              ) : (
                b.invoices.map((inv) => (
                  <TR key={inv.id}>
                    <TD className="font-medium">{inv.period}</TD>
                    <TD className="text-right tabular-nums">{fmtInt(inv.credits)}</TD>
                    <TD className="text-right tabular-nums">{fmtInr(inv.amount_inr)}</TD>
                    <TD>
                      <Badge tone={inv.status === 'paid' ? 'success' : 'warning'}>{inv.status === 'paid' ? 'Paid' : 'Due'}</Badge>
                    </TD>
                    <TD className="text-right">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span tabIndex={0} className="inline-block">
                            <Button variant="ghost" size="sm" disabled aria-label={`Download invoice ${inv.id}`}>
                              <Download className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>mock</TooltipContent>
                      </Tooltip>
                    </TD>
                  </TR>
                ))
              )}
            </TBody>
          </Table>
        </div>
      </ChartCard>
    </div>
  );
}
