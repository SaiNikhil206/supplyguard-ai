import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  Building2,
  CheckCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useDashboardSummary, useRiskCases, useSuppliers } from '@/api/queries';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { PageHeader } from '@/components/patterns';
import { Button, Card, ErrorState, Money } from '@/components/ui';
import { Skeleton } from '@/components/ui/Spinner';
import { ChartCard } from '@/components/patterns';
import { ExposureBars } from '@/features/overview/charts/ExposureBars';
import { PipelineBars } from '@/features/overview/charts/PipelineBars';
import { RecoveryRadial } from '@/features/overview/charts/RecoveryRadial';
import { SeverityDonut } from '@/features/overview/charts/SeverityDonut';
import { RiskLevelStack, SupplierMixChart } from '@/features/overview/charts/SupplierMix';
import { LatestCasesFeed, PendingApprovalList } from '@/features/overview/CaseLists';
import { KpiCard } from '@/features/overview/KpiCard';
import { CasesTrendChart, ExposureTrendChart } from '@/features/overview/TrendCharts';
import { Widget } from '@/features/overview/Widget';
import { greeting, hasTrend, trendDelta } from '@/features/overview/format';
import {
  groupSuppliers,
  isOpenCase,
  latestCases,
  pendingApprovalCases,
  pipelineCounts,
  recoveryRate,
  riskLevelCounts,
  severityCounts,
  topSuppliersByExposure,
} from '@/lib/overviewStats';

const KPI_LABELS = [
  'Suppliers',
  'Open POs',
  'Active shipments',
  'Exposure',
  'Open risk cases',
  'Recovered value',
] as const;

const KPI_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6';

function LivePulse({ updatedAt }: { updatedAt: number }) {
  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : '—';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      Live · updated {time}
    </span>
  );
}

const viewAll = (to: string, label: string) => (
  <Link to={to} className="text-xs font-medium text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    {label}
  </Link>
);

const chip = (icon: React.ReactNode, text: string, cls: string) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
    {icon} {text}
  </span>
);

export default function ExecutiveOverview() {
  const summary = useDashboardSummary();
  const cases = useRiskCases({ page_size: 100 });
  const suppliers = useSuppliers({ page_size: 100 });
  const { me } = useAuth();

  const { data, isPending, isError, error, refetch, dataUpdatedAt } = summary;
  const apiErr = error instanceof ApiError ? error : null;
  const firstName = me?.user.full_name?.split(' ')[0];

  const expDelta = data ? trendDelta(data.exposure_trend) : undefined;
  const caseDelta = data ? trendDelta(data.cases_trend) : undefined;
  const emptyTrends = !!data && !hasTrend(data.exposure_trend) && !hasTrend(data.cases_trend);

  const caseRows = cases.data?.results ?? [];
  const supplierRows = suppliers.data?.results ?? [];
  const casesPartial = !!cases.data && cases.data.count > caseRows.length;
  const suppliersPartial = !!suppliers.data && suppliers.data.count > supplierRows.length;
  const sample = (partial: boolean, shown: number, total?: number) =>
    partial ? `Based on the latest ${shown} of ${total}` : undefined;

  const openCases = caseRows.filter(isOpenCase);
  const sev = severityCounts(caseRows);
  const pending = pendingApprovalCases(caseRows);
  const rate = data ? recoveryRate(Number(data.recovered_value.amount), Number(data.exposure.amount)) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={me?.tenant.name ?? 'Overview'}
        title="Executive Overview"
        description={`${greeting()}${firstName ? `, ${firstName}` : ''}. Supply-chain exposure, open risk cases and recovery at a glance.`}
        meta={<LivePulse updatedAt={dataUpdatedAt} />}
        actions={
          <Button asChild>
            <Link to="/risk">
              Open Risk Command Center
              <ArrowRight aria-hidden="true" className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {isError ? (
        <Card>
          <ErrorState
            title="Could not load the overview"
            message={error instanceof Error ? error.message : 'Unexpected error.'}
            correlationId={apiErr?.correlationId ?? undefined}
            onRetry={() => void refetch()}
          />
        </Card>
      ) : (
        <>
          <section aria-label="Key metrics" className={KPI_GRID}>
            {isPending || !data ? (
              KPI_LABELS.map((l) => <KpiCard key={l} label={l} value={null} icon={null} tone="violet" loading />)
            ) : (
              <>
                <KpiCard label="Suppliers" value={data.suppliers} icon={<Building2 />} tone="violet" hint="In your network" />
                <KpiCard label="Open POs" value={data.open_pos} icon={<Boxes />} tone="sky" hint="Awaiting delivery" />
                <KpiCard label="Active shipments" value={data.active_shipments} icon={<Truck />} tone="indigo" hint="In transit" />
                <KpiCard
                  label="Exposure"
                  value={<Money value={data.exposure} />}
                  icon={<AlertTriangle />}
                  tone="rose"
                  trend={data.exposure_trend}
                  delta={
                    expDelta
                      ? { value: `${expDelta.pct}%`, direction: expDelta.up ? 'up' : 'down', tone: expDelta.up ? 'bad' : 'good' }
                      : undefined
                  }
                  hint={expDelta ? 'vs. period start' : undefined}
                />
                <KpiCard
                  label="Open risk cases"
                  value={
                    <Link to="/risk" className="text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      {data.open_cases}
                    </Link>
                  }
                  icon={<Activity />}
                  tone="amber"
                  trend={data.cases_trend}
                  delta={
                    caseDelta
                      ? { value: `${caseDelta.pct}%`, direction: caseDelta.up ? 'up' : 'down', tone: caseDelta.up ? 'bad' : 'good' }
                      : undefined
                  }
                  hint={caseDelta ? 'vs. period start' : 'View risk cases'}
                />
                <KpiCard
                  label="Recovered value"
                  value={<Money value={data.recovered_value} />}
                  icon={<ShieldCheck />}
                  tone="emerald"
                  hint={rate != null ? `${rate}% recovery rate` : undefined}
                />
              </>
            )}
          </section>

          <section aria-label="Trends" className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <ChartCard
              title="Exposure trend"
              description="Value of purchase orders exposed to open disruptions"
              className="lg:col-span-3"
              legend={chip(<Banknote aria-hidden="true" className="h-3 w-3" />, 'Exposure', 'bg-primary/10 text-primary')}
            >
              {isPending || !data ? (
                <div data-testid="chart-skeleton">
                  <Skeleton className="h-72 w-full rounded-xl" />
                </div>
              ) : emptyTrends || !hasTrend(data.exposure_trend) ? (
                <EmptyTrend text="Exposure history will appear once disruptions are tracked." />
              ) : (
                <ExposureTrendChart data={data.exposure_trend} />
              )}
            </ChartCard>
            <ChartCard
              title="Risk cases trend"
              description="Open cases over time"
              className="lg:col-span-2"
              legend={chip(
                <Activity aria-hidden="true" className="h-3 w-3" />,
                'Cases',
                'bg-amber-500/10 text-amber-600 dark:text-amber-400',
              )}
            >
              {isPending || !data ? (
                <div data-testid="chart-skeleton">
                  <Skeleton className="h-72 w-full rounded-xl" />
                </div>
              ) : emptyTrends || !hasTrend(data.cases_trend) ? (
                <EmptyTrend text="Case history will appear once risk cases are opened." />
              ) : (
                <CasesTrendChart data={data.cases_trend} />
              )}
            </ChartCard>
          </section>
        </>
      )}

      <section aria-label="Case insights" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Widget
          title="Open cases by severity"
          description={sample(casesPartial, caseRows.length, cases.data?.count) ?? 'Cases that still need action'}
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          empty={openCases.length === 0 ? { title: 'No open cases', description: 'Nothing needs action right now.' } : null}
          skeleton="h-64"
        >
          <SeverityDonut data={sev} />
        </Widget>
        <Widget
          title="Cases by status"
          description="Pipeline from detection to recovery"
          className="xl:col-span-1"
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          empty={caseRows.length === 0 ? { title: 'No risk cases yet', description: 'Cases appear when a disruption is detected.' } : null}
          skeleton="h-64"
        >
          <PipelineBars data={pipelineCounts(caseRows)} />
        </Widget>
        <Widget
          title="Recovery rate"
          description="Recovered value vs. value still exposed"
          className="md:col-span-2 xl:col-span-1"
          isPending={isPending}
          isError={false}
          empty={rate == null ? { title: 'No recovery data yet', description: 'Shown once exposure or recovered value is recorded.' } : null}
          skeleton="h-64"
        >
          {data && rate != null && (
            <RecoveryRadial pct={rate} recovered={Number(data.recovered_value.amount)} exposed={Number(data.exposure.amount)} />
          )}
        </Widget>
      </section>

      <section aria-label="Supplier insights" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Widget
          title="Top suppliers by exposure"
          description="Open cases only"
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          legend={viewAll('/suppliers', 'All suppliers')}
          empty={topSuppliersByExposure(caseRows).length === 0 ? { title: 'No exposed suppliers', description: 'No open cases carry exposure.' } : null}
          skeleton="h-56"
        >
          <ExposureBars data={topSuppliersByExposure(caseRows)} />
        </Widget>
        <Widget
          title="Suppliers by risk level"
          description={sample(suppliersPartial, supplierRows.length, suppliers.data?.count) ?? 'Current risk rating'}
          isPending={suppliers.isPending}
          isError={suppliers.isError}
          onRetry={() => void suppliers.refetch()}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="h-56"
        >
          <RiskLevelStack data={riskLevelCounts(supplierRows)} />
        </Widget>
        <Widget
          title="Suppliers by category / region"
          description="Where the network is concentrated"
          className="md:col-span-2 xl:col-span-1"
          isPending={suppliers.isPending}
          isError={suppliers.isError}
          onRetry={() => void suppliers.refetch()}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="h-56"
        >
          <SupplierMixChart byCategory={groupSuppliers(supplierRows, 'category')} byCountry={groupSuppliers(supplierRows, 'country')} />
        </Widget>
      </section>

      <section aria-label="Activity" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Widget
          title="Pending approvals"
          description={cases.data ? `${pending.length} awaiting a decision` : 'Recommendations awaiting a decision'}
          legend={viewAll('/approvals', 'Open approvals')}
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          skeleton="h-56"
        >
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-violet-500/10 px-3 py-1 text-sm font-semibold text-violet-600 dark:text-violet-400">
            <CheckCheck aria-hidden="true" className="h-4 w-4" />
            <span data-testid="pending-count">{pending.length}</span>
            <span className="font-normal">pending</span>
          </div>
          <PendingApprovalList cases={pending} />
        </Widget>
        <Widget
          title="Latest disruptions"
          description="Most recent risk cases"
          legend={viewAll('/risk', 'View all')}
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          skeleton="h-56"
        >
          <LatestCasesFeed cases={latestCases(caseRows)} />
        </Widget>
      </section>
    </div>
  );
}

function EmptyTrend({ text }: { text: string }) {
  return (
    <div className="flex h-72 flex-col items-center justify-center gap-1 text-center">
      <h3 className="text-base font-semibold">No trend data yet</h3>
      <p className="max-w-sm text-sm text-muted">{text}</p>
    </div>
  );
}
