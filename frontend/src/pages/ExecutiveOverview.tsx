import { Link } from 'react-router-dom';
import { Activity, ArrowRight, Boxes, Building2, Truck } from 'lucide-react';
import { useDashboardSummary, useRiskCases, useSuppliers } from '@/api/queries';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { BarList, StatStrip, type StatItem } from '@/components/patterns';
import { Button, Card, ErrorState } from '@/components/ui';
import { PageHeader } from '@/components/ui/PageHeader';
import { Skeleton } from '@/components/ui/Spinner';
import { RiskLevelStack } from '@/features/overview/charts/RiskLevelStack';
import { SeverityDonut } from '@/features/overview/charts/SeverityDonut';
import { ExposureHero } from '@/features/overview/ExposureHero';
import { LatestCasesFeed } from '@/features/overview/LatestCases';
import { CompactMoney } from '@/features/overview/money';
import { PendingApprovals } from '@/features/overview/PendingApprovals';
import { OffPathCounts, StatusRail } from '@/features/overview/StatusRail';
import { SupplierMix } from '@/features/overview/SupplierMix';
import { CasesTrendChart } from '@/features/overview/TrendCharts';
import { Widget, WidgetLink } from '@/features/overview/Widget';
import { deltaLabel, greeting, hasTrend, trendDelta } from '@/features/overview/format';
import { shortDate } from '@/lib/format';
import {
  groupSuppliers,
  isOpenCase,
  latestCases,
  pendingApprovalCases,
  riskLevelCounts,
  severityCounts,
  topSuppliersByExposure,
} from '@/lib/overviewStats';

function LiveStatus({ updatedAt }: { updatedAt: number }) {
  const time = updatedAt ? new Date(updatedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success-fill ring-4 ring-success-fill/15" />
      {time ? `Live, updated ${time}` : 'Live'}
    </span>
  );
}

export default function ExecutiveOverview() {
  const summary = useDashboardSummary();
  const cases = useRiskCases({ page_size: 100 });
  const suppliers = useSuppliers({ page_size: 100 });
  const { me } = useAuth();

  const { data, isError, error, refetch, dataUpdatedAt } = summary;
  const apiErr = error instanceof ApiError ? error : null;
  const firstName = me?.user.full_name?.split(' ')[0];

  const caseRows = cases.data?.results ?? [];
  const supplierRows = suppliers.data?.results ?? [];
  const sample = (total: number | undefined, shown: number) =>
    total != null && total > shown ? `Based on the latest ${shown} of ${total}` : undefined;

  const openCases = caseRows.filter(isOpenCase);
  const pending = pendingApprovalCases(caseRows);
  const top = topSuppliersByExposure(caseRows, 3);
  const caseState = { isPending: cases.isPending, isError: cases.isError, onRetry: () => void cases.refetch() };
  const supplierState = { isPending: suppliers.isPending, isError: suppliers.isError, onRetry: () => void suppliers.refetch() };

  const caseDelta = data ? trendDelta(data.cases_trend) : undefined;
  const stats: StatItem[] = data
    ? [
        {
          label: 'Open risk cases',
          value: data.open_cases,
          icon: <Activity />,
          to: '/risk',
          ariaLabel: 'Open risk cases',
          delta: caseDelta ? { label: deltaLabel(caseDelta), tone: caseDelta.up ? 'bad' : 'good' } : undefined,
          hint: caseDelta ? `since ${shortDate(data.cases_trend[0].date)}` : 'need action',
        },
        { label: 'Suppliers', value: data.suppliers, icon: <Building2 />, to: '/suppliers', ariaLabel: 'Suppliers', hint: 'in your network' },
        { label: 'Open POs', value: data.open_pos, icon: <Boxes />, hint: 'awaiting delivery' },
        { label: 'Active shipments', value: data.active_shipments, icon: <Truck />, hint: 'in transit' },
      ]
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Executive Overview"
        description={`${greeting()}${firstName ? `, ${firstName}` : ''}. Here is what is at risk and what needs a decision.`}
        meta={<LiveStatus updatedAt={dataUpdatedAt} />}
        actions={
          <Button asChild variant="secondary">
            <Link to="/risk">
              Open Risk Command Center
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      <section aria-label="Key metrics" data-tour="overview-kpis" className="space-y-5">
        <div className="grid gap-5 xl:grid-cols-12">
          {isError ? (
            <Card className="min-w-0 xl:col-span-8">
              <ErrorState
                title="Could not load the overview"
                message={error instanceof Error ? error.message : 'Unexpected error.'}
                correlationId={apiErr?.correlationId ?? undefined}
                onRetry={() => void refetch()}
              />
            </Card>
          ) : !data ? (
            <div data-testid="hero-skeleton" aria-busy="true" className="flex min-h-[18rem] flex-col xl:col-span-8">
              <Skeleton className="w-full flex-1 rounded-2xl" />
            </div>
          ) : (
            <ExposureHero data={data} className="xl:col-span-8" />
          )}
          <Widget
            title="Pending approvals"
            className="xl:col-span-4"
            bodyClassName="pt-3"
            action={
              cases.data && (
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-2 text-xs font-semibold text-accent-foreground">
                  <span data-testid="pending-count">{pending.length}</span>
                  <span className="sr-only"> awaiting a decision</span>
                </span>
              )
            }
            {...caseState}
            skeleton="min-h-48"
          >
            <PendingApprovals cases={pending} />
          </Widget>
        </div>

        {!isError && <StatStrip items={stats} loading={data ? undefined : 4} />}
      </section>

      <div className="grid gap-5 xl:grid-cols-12">
        <Widget
          title="Cases by status"
          description="From detection to recovery"
          className="xl:col-span-7"
          action={<WidgetLink to="/risk">Open Risk Command Center</WidgetLink>}
          footer={<OffPathCounts cases={caseRows} />}
          {...caseState}
          empty={caseRows.length === 0 ? { title: 'No risk cases yet', description: 'Cases appear when a disruption is detected.' } : null}
          skeleton="min-h-40"
        >
          <StatusRail cases={caseRows} />
        </Widget>
        <Widget
          title="Open cases by severity"
          description={sample(cases.data?.count, caseRows.length) ?? 'Cases that still need action'}
          className="xl:col-span-5"
          action={<WidgetLink to="/risk">View open cases</WidgetLink>}
          {...caseState}
          empty={openCases.length === 0 ? { title: 'No open cases', description: 'Nothing needs action right now.' } : null}
          skeleton="min-h-40"
        >
          <SeverityDonut data={severityCounts(caseRows)} />
        </Widget>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {!isError && (
          <Widget
            title="Risk cases trend"
            description="Open cases per day"
            className="md:col-span-2 xl:col-span-1"
            skeletonTestId="chart-skeleton"
            isPending={!data}
            isError={false}
            empty={data && !hasTrend(data.cases_trend) ? { title: 'No trend data yet', description: 'Case history will appear once risk cases are opened.' } : null}
            skeleton="min-h-44"
          >
            {data && <CasesTrendChart data={data.cases_trend} />}
          </Widget>
        )}
        <Widget
          title="Top suppliers by exposure"
          description="Open cases only"
          action={<WidgetLink to="/suppliers">All suppliers</WidgetLink>}
          {...caseState}
          empty={top.length === 0 ? { title: 'No exposed suppliers', description: 'No open cases carry exposure.' } : null}
          skeleton="min-h-44"
        >
          <BarList
            aria-label="Top suppliers by exposure"
            className="flex-1"
            items={top.map((s) => ({
              id: s.supplierId,
              label: s.name,
              value: s.exposure,
              display: <CompactMoney value={{ amount: s.exposure, currency: s.currency }} />,
              hint: `${s.cases} open ${s.cases === 1 ? 'case' : 'cases'}`,
              to: `/suppliers/${encodeURIComponent(s.supplierId)}`,
            }))}
          />
        </Widget>
        <Widget
          title="Suppliers by risk level"
          description={sample(suppliers.data?.count, supplierRows.length) ?? 'Current risk rating'}
          action={<WidgetLink to="/suppliers">Browse suppliers</WidgetLink>}
          {...supplierState}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="min-h-44"
        >
          <RiskLevelStack data={riskLevelCounts(supplierRows)} />
        </Widget>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        <Widget
          title="Latest disruptions"
          description="Most recent risk cases"
          className="xl:col-span-8"
          bodyClassName="!px-2 !pb-2 !pt-2"
          action={<WidgetLink to="/risk">View all</WidgetLink>}
          {...caseState}
          skeleton="min-h-56"
        >
          <LatestCasesFeed cases={latestCases(caseRows, 5)} />
        </Widget>
        <Widget
          title="Suppliers by category / region"
          description="Where the network is concentrated"
          className="xl:col-span-4"
          {...supplierState}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="min-h-56"
        >
          <SupplierMix byCategory={groupSuppliers(supplierRows, 'category')} byCountry={groupSuppliers(supplierRows, 'country')} />
        </Widget>
      </div>
    </div>
  );
}
