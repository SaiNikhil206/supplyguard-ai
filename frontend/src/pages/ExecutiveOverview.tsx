import { useState } from 'react';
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
import { SupplierMix, type MixField } from '@/features/overview/SupplierMix';
import { CasesTrendChart } from '@/features/overview/TrendCharts';
import { Widget, WidgetLink } from '@/features/overview/Widget';
import { greeting, hasTrend, totalOf, trendWindow } from '@/features/overview/format';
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
      {/* The hidden tail holds the final width, so the header does not re-wrap when the time arrives. */}
      <span className="tabular-nums">
        Live<span className={time ? undefined : 'invisible'}>, updated {time ?? '00:00'}</span>
      </span>
    </span>
  );
}

export default function ExecutiveOverview() {
  const summary = useDashboardSummary();
  const cases = useRiskCases({ page_size: 100 });
  const suppliers = useSuppliers({ page_size: 100 });
  const { me } = useAuth();
  const [mixField, setMixField] = useState<MixField>('category');

  const { data, isError, error, refetch, dataUpdatedAt } = summary;
  const apiErr = error instanceof ApiError ? error : null;
  const firstName = me?.user.full_name?.split(' ')[0];

  const caseRows = cases.data?.results ?? [];
  const supplierRows = suppliers.data?.results ?? [];
  const sample = (total: number | undefined, shown: number) =>
    total != null && total > shown ? `Based on the latest ${shown} of ${total}` : undefined;

  const openCases = caseRows.filter(isOpenCase);
  const pending = pendingApprovalCases(caseRows);
  const top = topSuppliersByExposure(caseRows);
  const caseState = { isPending: cases.isPending, isError: cases.isError, onRetry: () => void cases.refetch() };
  const supplierState = { isPending: suppliers.isPending, isError: suppliers.isError, onRetry: () => void suppliers.refetch() };

  const newCases = data && hasTrend(data.cases_trend) ? { n: totalOf(data.cases_trend), days: data.cases_trend.length } : null;
  const caseSeries = newCases ? trendWindow(data!.cases_trend) : [];
  const stats: StatItem[] = data
    ? [
        {
          label: 'Open risk cases',
          value: data.open_cases,
          icon: <Activity />,
          to: '/risk',
          hint: newCases ? `${newCases.n} new in the last ${newCases.days} days` : 'need action',
        },
        { label: 'Suppliers', value: data.suppliers, icon: <Building2 />, to: '/suppliers', hint: 'in your network' },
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
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-12">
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
            <div data-testid="hero-skeleton" aria-busy="true" className="flex min-h-[22.5rem] flex-col md:min-h-[23.75rem] xl:col-span-8 xl:min-h-[19.25rem]">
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
              <span className="flex shrink-0 items-center gap-3">
                {cases.data && (
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-2 text-xs font-semibold text-accent-foreground">
                    <span data-testid="pending-count">{pending.length}</span>
                    <span className="sr-only"> awaiting a decision</span>
                  </span>
                )}
                <WidgetLink to="/approvals">All approvals</WidgetLink>
              </span>
            }
            {...caseState}
            skeleton="min-h-[15rem] md:min-h-48"
          >
            <PendingApprovals cases={pending} />
          </Widget>
        </div>

        {!isError && <StatStrip items={stats} loading={data ? undefined : 4} />}
      </section>

      {/* One grid, so cards pair up from md; from xl the rows are 7/5, 4/4/4 and 8/4. */}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-12">
        <Widget
          title="Cases by status"
          description="From detection to recovery"
          className="md:col-span-2 xl:col-span-7"
          action={<WidgetLink to="/risk">Open Risk Command Center</WidgetLink>}
          // With no case the seven stages still show: they explain the way from detection to recovery.
          footer={
            caseRows.length === 0 ? (
              <p className="text-13 text-muted">No risk cases yet. Cases appear when a disruption is detected.</p>
            ) : (
              <OffPathCounts cases={caseRows} />
            )
          }
          {...caseState}
          skeleton="min-h-40 md:min-h-32 xl:min-h-40"
        >
          <StatusRail cases={caseRows} />
        </Widget>
        <Widget
          title="Open cases by severity"
          description={sample(cases.data?.count, caseRows.length) ?? 'Cases that still need action'}
          className={isError ? 'md:col-span-2 xl:col-span-5' : 'xl:col-span-5'}
          action={<WidgetLink to="/risk">View open cases</WidgetLink>}
          {...caseState}
          empty={openCases.length === 0 ? { title: 'No open cases', description: 'Nothing needs action right now.' } : null}
          skeleton="min-h-40"
        >
          <SeverityDonut data={severityCounts(caseRows)} />
        </Widget>
        {!isError && (
          <Widget
            title="Risk cases trend"
            description={newCases ? `New cases per day, ${newCases.n} in ${caseSeries.length} days` : 'New cases per day'}
            className="xl:col-span-4"
            skeletonTestId="chart-skeleton"
            isPending={!data}
            isError={false}
            empty={
              !data || (newCases && newCases.n > 0)
                ? null
                : newCases
                  ? { title: `No new cases in the last ${newCases.days} days` }
                  : { title: 'No trend data yet', description: 'Case history will appear once risk cases are opened.' }
            }
            skeleton="min-h-44"
          >
            {data && <CasesTrendChart data={caseSeries} />}
          </Widget>
        )}
        <Widget
          title="Top suppliers by exposure"
          description="Open cases only"
          className={isError ? 'xl:col-span-6' : 'xl:col-span-4'}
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
          className={isError ? 'xl:col-span-6' : 'xl:col-span-4'}
          description={sample(suppliers.data?.count, supplierRows.length) ?? 'Current risk rating'}
          action={<WidgetLink to="/suppliers">Browse suppliers</WidgetLink>}
          {...supplierState}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="min-h-44"
        >
          <RiskLevelStack data={riskLevelCounts(supplierRows)} />
        </Widget>
        <Widget
          title="Latest disruptions"
          description="Most recent risk cases"
          className="md:col-span-2 xl:col-span-8"
          bodyClassName="!px-2 !pb-2 !pt-2"
          action={<WidgetLink to="/risk">View all</WidgetLink>}
          {...caseState}
          empty={caseRows.length === 0 ? { title: 'No disruptions recorded yet' } : null}
          skeleton="min-h-56"
        >
          <LatestCasesFeed cases={latestCases(caseRows, 5)} />
        </Widget>
        <Widget
          title={mixField === 'category' ? 'Suppliers by category' : 'Suppliers by region'}
          description="Where the network is concentrated"
          className="md:col-span-2 xl:col-span-4"
          {...supplierState}
          empty={supplierRows.length === 0 ? { title: 'No suppliers yet' } : null}
          skeleton="min-h-56"
        >
          <SupplierMix
            field={mixField}
            onFieldChange={setMixField}
            byCategory={groupSuppliers(supplierRows, 'category', 5)}
            byCountry={groupSuppliers(supplierRows, 'country', 5)}
          />
        </Widget>
      </div>
    </div>
  );
}
