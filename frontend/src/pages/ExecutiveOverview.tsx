import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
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
import { Button, Card, ErrorState, formatMoney, type MoneyValue } from '@/components/ui';
import { compactInr } from '@/lib/format';
import { ExposureBars } from '@/features/overview/charts/ExposureBars';
import { PipelineBars } from '@/features/overview/charts/PipelineBars';
import { RecoveryRadial } from '@/features/overview/charts/RecoveryRadial';
import { SeverityDonut } from '@/features/overview/charts/SeverityDonut';
import { RiskLevelStack, SupplierMixChart } from '@/features/overview/charts/SupplierMix';
import { LatestCasesFeed, PendingApprovalList } from '@/features/overview/CaseLists';
import { KpiCard } from '@/features/overview/KpiCard';
import { CasesTrendChart, ExposureTrendChart } from '@/features/overview/TrendCharts';
import { OverviewSection } from '@/features/overview/OverviewSection';
import { Widget } from '@/features/overview/Widget';
import { deltaLabel, greeting, hasTrend, trendDelta } from '@/features/overview/format';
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
  'Exposure',
  'Open risk cases',
  'Recovered value',
  'Suppliers',
  'Open POs',
  'Active shipments',
] as const;

/** Compact currency (₹44.75L style) that never touches the tile edge; the full value is in the tooltip and read by screen readers. */
function CompactMoney({ value }: { value: MoneyValue }) {
  const full = formatMoney(value);
  const n = Number(value.amount);
  return (
    <span title={full} className="tabular-nums">
      <span aria-hidden="true">{value.currency === 'INR' && Number.isFinite(n) ? compactInr(n) : full}</span>
      <span className="sr-only">{full}</span>
    </span>
  );
}

const KPI_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6';

function LivePulse({ updatedAt }: { updatedAt: number }) {
  const time = updatedAt
    ? new Date(updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : '—';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-400">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      Live · updated {time}
    </span>
  );
}

const toChip = (d: NonNullable<ReturnType<typeof trendDelta>>) => ({
  value: deltaLabel(d),
  direction: d.up ? ('up' as const) : ('down' as const),
  tone: d.up ? ('bad' as const) : ('good' as const),
});

const viewAll = (to: string, label: string) => (
  <Link to={to} className="text-xs font-medium text-primary hover:underline rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    {label}
  </Link>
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
          <section aria-label="Key metrics" data-tour="overview-kpis" className={KPI_GRID}>
            {isPending || !data ? (
              KPI_LABELS.map((l) => <KpiCard key={l} label={l} value={null} icon={null} tone="violet" loading />)
            ) : (
              <>
                <KpiCard
                  label="Exposure"
                  value={<CompactMoney value={data.exposure} />}
                  icon={<AlertTriangle />}
                  tone="rose"
                  to="/risk"
                  delta={expDelta ? toChip(expDelta) : undefined}
                  hint={expDelta ? 'vs. period start' : 'View risk cases'}
                />
                <KpiCard
                  label="Open risk cases"
                  value={data.open_cases}
                  icon={<Activity />}
                  tone="amber"
                  to="/risk"
                  delta={caseDelta ? toChip(caseDelta) : undefined}
                  hint={caseDelta ? 'vs. period start' : 'View risk cases'}
                />
                <KpiCard
                  label="Recovered value"
                  value={<CompactMoney value={data.recovered_value} />}
                  icon={<ShieldCheck />}
                  tone="emerald"
                  to="/risk?status=RECOVERED"
                  hint={rate != null ? `${rate}% recovery rate` : 'View recovered cases'}
                />
                <KpiCard label="Suppliers" value={data.suppliers} icon={<Building2 />} tone="violet" to="/suppliers" hint="In your network" />
                <KpiCard label="Open POs" value={data.open_pos} icon={<Boxes />} tone="sky" hint="Awaiting delivery" />
                <KpiCard label="Active shipments" value={data.active_shipments} icon={<Truck />} tone="indigo" hint="In transit" />
              </>
            )}
          </section>

          <OverviewSection
            title="Risk posture"
            description="Where open cases stand today and how the caseload is moving."
            gridClass="md:grid-cols-2 2xl:grid-cols-4"
          >
            <Widget
              title="Open cases by severity"
              description={sample(casesPartial, caseRows.length, cases.data?.count) ?? 'Cases that still need action'}
              footer={viewAll('/risk', 'View open cases')}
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
              footer={viewAll('/risk', 'Open Risk Command Center')}
              isPending={cases.isPending}
              isError={cases.isError}
              onRetry={() => void cases.refetch()}
              empty={caseRows.length === 0 ? { title: 'No risk cases yet', description: 'Cases appear when a disruption is detected.' } : null}
              skeleton="h-64"
            >
              <PipelineBars data={pipelineCounts(caseRows)} />
            </Widget>
            <Widget
              title="Risk cases trend"
              description="Open cases over time"
              skeletonTestId="chart-skeleton"
              isPending={isPending || !data}
              isError={false}
              empty={
                data && (emptyTrends || !hasTrend(data.cases_trend))
                  ? { title: 'No trend data yet', description: 'Case history will appear once risk cases are opened.' }
                  : null
              }
              skeleton="h-64"
            >
              {data && <CasesTrendChart data={data.cases_trend} />}
            </Widget>
            <Widget
              title="Recovery rate"
              description="Recovered value vs. value still exposed"
              footer={viewAll('/risk?status=RECOVERED', 'View recovered cases')}
              isPending={isPending}
              isError={false}
              empty={rate == null ? { title: 'No recovery data yet', description: 'Shown once exposure or recovered value is recorded.' } : null}
              skeleton="h-64"
            >
              {data && rate != null && (
                <RecoveryRadial pct={rate} recovered={Number(data.recovered_value.amount)} exposed={Number(data.exposure.amount)} />
              )}
            </Widget>
          </OverviewSection>

          <OverviewSection
            title="Recovery and exposure"
            description="Value at risk over time and the suppliers that carry it."
            gridClass="md:grid-cols-2 lg:grid-cols-4"
          >
            <Widget
              title="Exposure trend"
              description="Value of purchase orders exposed to open disruptions"
              className="md:col-span-2"
              skeletonTestId="chart-skeleton"
              isPending={isPending || !data}
              isError={false}
              empty={
                data && (emptyTrends || !hasTrend(data.exposure_trend))
                  ? { title: 'No trend data yet', description: 'Exposure history will appear once disruptions are tracked.' }
                  : null
              }
              skeleton="h-72"
            >
              {data && <ExposureTrendChart data={data.exposure_trend} />}
            </Widget>
            <Widget
              title="Top suppliers by exposure"
              description="Open cases only"
              footer={viewAll('/suppliers', 'All suppliers')}
              isPending={cases.isPending}
              isError={cases.isError}
              onRetry={() => void cases.refetch()}
              empty={topSuppliersByExposure(caseRows).length === 0 ? { title: 'No exposed suppliers', description: 'No open cases carry exposure.' } : null}
              skeleton="h-56"
            >
              <ExposureBars data={topSuppliersByExposure(caseRows)} />
            </Widget>
            <Widget
              title="Suppliers by risk level"
              description={sample(suppliersPartial, supplierRows.length, suppliers.data?.count) ?? 'Current risk rating'}
              footer={viewAll('/suppliers', 'Browse suppliers')}
              isPending={suppliers.isPending}
              isError={suppliers.isError}
              onRetry={() => void suppliers.refetch()}
              empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
              skeleton="h-56"
            >
              <RiskLevelStack data={riskLevelCounts(supplierRows)} />
            </Widget>
          </OverviewSection>
        </>
      )}

      <OverviewSection
        title="Network and activity"
        description="Where the supplier base is concentrated and what needs a decision."
        gridClass="items-start md:grid-cols-2 xl:grid-cols-3"
      >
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
        <Widget
          title="Pending approvals"
          description={cases.data ? `${pending.length} awaiting a decision` : 'Recommendations awaiting a decision'}
          footer={viewAll('/approvals', 'Open approvals')}
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          skeleton="h-56"
        >
          <div className="mb-3 inline-flex items-center gap-2 self-start rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
            <CheckCheck aria-hidden="true" className="h-4 w-4" />
            <span data-testid="pending-count">{pending.length}</span>
            <span className="font-normal">pending</span>
          </div>
          <PendingApprovalList cases={pending} />
        </Widget>
        <Widget
          title="Latest disruptions"
          description="Most recent risk cases"
          footer={viewAll('/risk', 'View all')}
          isPending={cases.isPending}
          isError={cases.isError}
          onRetry={() => void cases.refetch()}
          skeleton="h-56"
        >
          <LatestCasesFeed cases={latestCases(caseRows, 5)} />
        </Widget>
      </OverviewSection>
    </div>
  );
}
