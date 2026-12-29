import { Link, useParams } from 'react-router-dom';
import { Activity, Clock, PackageSearch, ShieldCheck, Timer, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSupplier } from '@/api/queries';
import { ApiError } from '@/api/client';
import { useCrumbLabel } from '@/layout/crumbLabel';
import type { SupplierDetail as SupplierDetailData } from '@/api/types';
import { StatStrip } from '@/components/patterns';
import { Badge, Button, Card, EmptyState, ErrorState, Money, PageHeader, Skeleton } from '@/components/ui';
import { AuditSection } from '@/features/suppliers/detail/AuditSection';
import { CasesSection, ExposureSection } from '@/features/suppliers/detail/CaseSections';
import { LifecycleSection, ScorecardSection } from '@/features/suppliers/detail/LifecycleSections';
import { DisruptionHistory } from '@/features/suppliers/detail/DisruptionHistory';
import { RiskScorePanel } from '@/features/suppliers/riskScore/RiskScorePanel';
import { countryName } from '@/features/suppliers/list/risk';
import { SUPPLIER_STATUS } from '@/features/suppliers/status';

function LoadingView() {
  return (
    <div aria-busy="true" data-testid="supplier-skeleton" className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
      </div>
      <Skeleton className="h-24 rounded-lg" />
      <div className="grid gap-5 xl:grid-cols-12">
        <Skeleton className="h-96 rounded-lg xl:col-span-7" />
        <Skeleton className="h-96 rounded-lg xl:col-span-5" />
      </div>
    </div>
  );
}

/** A missing number is a sentence in normal size, never in the size of a number. */
const Missing = () => <span className="text-sm font-normal tracking-normal text-muted">Not available</span>;

function Profile({ s }: { s: SupplierDetailData }) {
  const facts: [string, ReactNode][] = [
    ['Supplier number', s.id],
    ['Category', s.category],
    ['Country', countryName(s.country)],
    ['Open purchase orders', s.open_po_count],
    [
      'Contact',
      s.contact_email ? (
        <a
          className="inline-flex min-h-6 max-w-full items-center break-all rounded-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          href={`mailto:${s.contact_email}`}
        >
          {s.contact_email}
        </a>
      ) : (
        <span className="text-muted">No contact email on file</span>
      ),
    ],
  ];
  return (
    <Card>
      <h2 className="px-5 pb-2 pt-4 text-base font-semibold">Profile</h2>
      <dl className="divide-y divide-border px-5 pb-2">
        {facts.map(([term, value]) => (
          <div key={term} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5">
            <dt className="text-13 text-muted">{term}</dt>
            <dd className="min-w-0 text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default function SupplierDetail() {
  const { id } = useParams<{ id: string }>();
  const q = useSupplier(id);
  useCrumbLabel(q.data?.name);

  if (q.isPending) {
    return (
      <section className="space-y-6">
        <LoadingView />
      </section>
    );
  }

  if (q.isError) {
    const err = q.error;
    if (err instanceof ApiError && err.status === 404) {
      return (
        <section className="space-y-6">
          <EmptyState
            icon={<PackageSearch />}
            title="Supplier not found"
            description={`No supplier with ID ${id} exists.`}
            action={
              <Button asChild variant="secondary" size="sm">
                <Link to="/suppliers">Back to suppliers</Link>
              </Button>
            }
          />
        </section>
      );
    }
    return (
      <section className="space-y-6">
        <ErrorState
          title="Could not load supplier"
          message={err.message}
          correlationId={err instanceof ApiError ? (err.correlationId ?? undefined) : undefined}
          onRetry={() => void q.refetch()}
        />
      </section>
    );
  }

  const s = q.data;
  const k = s.kpis;
  const status = SUPPLIER_STATUS[s.status];
  return (
    <section className="space-y-5">
      <PageHeader
        title={s.name}
        description="Risk, performance and disruption history of this supplier."
        meta={<Badge tone={s.status === 'ON_HOLD' ? 'warning' : 'neutral'}>{status?.label ?? s.status}</Badge>}
      />
      <section aria-label="Supplier performance">
        <h2 className="sr-only">Delivery, quality and open commitments over the last 12 months</h2>
        <StatStrip
          items={[
            { label: 'On-time delivery', value: `${k.on_time_delivery_pct}%`, icon: <Clock /> },
            {
              label: 'Quality pass',
              value: k.quality_pass_pct == null ? <Missing /> : `${k.quality_pass_pct}%`,
              hint: k.quality_pass_pct == null ? 'No quality data yet' : undefined,
              icon: <ShieldCheck />,
            },
            {
              label: 'Avg lead time',
              value:
                k.avg_lead_time_days == null ? <Missing /> : `${k.avg_lead_time_days} ${k.avg_lead_time_days === 1 ? 'day' : 'days'}`,
              hint: k.avg_lead_time_days == null ? 'No purchase orders yet' : undefined,
              icon: <Timer />,
            },
            { label: 'Open PO value', value: <Money value={k.open_po_value} />, icon: <Wallet /> },
            { label: 'Disruptions (12 months)', value: k.disruptions_last_12m, icon: <Activity /> },
          ]}
        />
      </section>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
        <div className="min-w-0 xl:col-span-7">
          <RiskScorePanel supplierId={s.id} level={s.risk_level} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 xl:col-span-5">
          <Profile s={s} />
          <DisruptionHistory items={s.disruption_history} />
        </div>
      </div>
      {/* Columns, not a grid: a card is as tall as its own data, never stretched to a neighbour. */}
      <div className="gap-5 xl:columns-2 [&>*]:mb-5 [&>*]:break-inside-avoid xl:[&>*:last-child]:mb-0">
        {/* This order lets the two columns come out about equally tall. */}
        <ExposureSection supplier={s} />
        <ScorecardSection supplierId={s.id} />
        <LifecycleSection supplierId={s.id} />
        <CasesSection supplierId={s.id} />
      </div>
      <AuditSection supplierId={s.id} />
    </section>
  );
}
