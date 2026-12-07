import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileWarning, LogOut, ShieldCheck, Star, UserPlus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { KpiTile, PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { useDocuments, useLifecycleSuppliers, useOffboardings } from './api';
import { DocumentsTab } from './DocumentsTab';
import { OffboardingTab } from './OffboardingTab';
import { PipelineTab } from './PipelineTab';
import { ScorecardTab } from './ScorecardTab';
import { ApprovalsTab } from './ApprovalsTab';
import { GRID_FILL, fillSpan } from '@/features/admin/ui/gridFill';
import { canRequestStage, computeKpis } from './logic';

const TABS = ['pipeline', 'documents', 'scorecard', 'offboarding', 'approvals'] as const;
type Tab = (typeof TABS)[number];

// 5 tiles: 2 -> 3 -> 5 columns; fillSpan spreads the short last row so no tile is orphaned.
const KPI_COLS = { base: 1, sm: 2, lg: 3, '2xl': 5 } as const;

export function LifecyclePage() {
  const [params, setParams] = useSearchParams();
  const { me } = useAuth();
  const canApprove = canRequestStage(me?.role);
  const raw = params.get('tab');
  const tab: Tab = (TABS as readonly string[]).includes(raw ?? '') && (raw !== 'approvals' || canApprove) ? (raw as Tab) : 'pipeline';

  const suppliers = useLifecycleSuppliers();
  const docs = useDocuments();
  const offs = useOffboardings();
  const kpis = useMemo(() => computeKpis(suppliers.data, docs.data, offs.data), [suppliers.data, docs.data, offs.data]);
  const loading = suppliers.isPending || docs.isPending || offs.isPending;

  const kpiTiles = [
    { label: 'In onboarding', value: kpis.onboarding, icon: <UserPlus />, hint: 'prospect to qualification' },
    { label: 'Qualified', value: kpis.qualified, icon: <ShieldCheck />, hint: 'cleared to supply' },
    { label: 'Docs expiring in 30 days', value: kpis.expiring, icon: <FileWarning />, hint: 'renew before they lapse' },
    { label: 'Offboarding in progress', value: kpis.offboarding, icon: <LogOut />, hint: 'exit checklists open' },
    { label: 'Avg scorecard', value: kpis.avgScore, icon: <Star />, hint: 'active suppliers, out of 100' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Supplier Lifecycle" description="Onboard, qualify, monitor and offboard suppliers in one place."
        meta={!loading && suppliers.data ? <span><strong>{suppliers.data.length}</strong> suppliers tracked</span> : undefined}
      />

      <section aria-label="Lifecycle summary" data-testid="lifecycle-kpis" className={GRID_FILL}>
        {kpiTiles.map((t, i) => (
          <div key={t.label} data-testid="kpi-cell" className={`${fillSpan(i, kpiTiles.length, KPI_COLS)} flex`}>
            <KpiTile className="w-full" label={t.label} loading={loading} value={t.value} icon={t.icon} hint={t.hint} />
          </div>
        ))}
      </section>

      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="scorecard">Scorecard</TabsTrigger>
          <TabsTrigger value="offboarding">Offboarding</TabsTrigger>
          {canApprove && <TabsTrigger value="approvals">Approvals</TabsTrigger>}
        </TabsList>
        <TabsContent value="pipeline">
          <PipelineTab />
        </TabsContent>
        <TabsContent value="documents">
          <DocumentsTab />
        </TabsContent>
        <TabsContent value="scorecard">
          <ScorecardTab />
        </TabsContent>
        <TabsContent value="offboarding">
          <OffboardingTab />
        </TabsContent>
        {canApprove && (
          <TabsContent value="approvals">
            <ApprovalsTab />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
