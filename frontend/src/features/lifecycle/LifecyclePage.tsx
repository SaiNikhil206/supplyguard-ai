import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileWarning, LogOut, ShieldCheck, Star, UserPlus } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { PageHeader } from '@/components/patterns';
import { KpiTile, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { useDocuments, useLifecycleSuppliers, useOffboardings } from './api';
import { DocumentsTab } from './DocumentsTab';
import { OffboardingTab } from './OffboardingTab';
import { PipelineTab } from './PipelineTab';
import { ScorecardTab } from './ScorecardTab';
import { ApprovalsTab } from './ApprovalsTab';
import { canRequestStage, computeKpis } from './logic';

const TABS = ['pipeline', 'documents', 'scorecard', 'offboarding', 'approvals'] as const;
type Tab = (typeof TABS)[number];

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

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Governance" title="Supplier Lifecycle" description="Onboard, qualify, monitor and offboard suppliers in one place." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiTile label="In onboarding" loading={loading} value={kpis.onboarding} icon={<UserPlus />} />
        <KpiTile label="Qualified" loading={loading} value={kpis.qualified} icon={<ShieldCheck />} />
        <KpiTile label="Docs expiring in 30 days" loading={loading} value={kpis.expiring} icon={<FileWarning />} />
        <KpiTile label="Offboarding in progress" loading={loading} value={kpis.offboarding} icon={<LogOut />} />
        <KpiTile label="Avg scorecard" loading={loading} value={kpis.avgScore} hint="active suppliers, out of 100" icon={<Star />} />
      </div>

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
