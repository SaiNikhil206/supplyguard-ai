import { useState } from "react";
import { Scale, ShieldAlert, SlidersHorizontal, Users } from "lucide-react";
import {
  ErrorState,
  PageHeader,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui";
import { useSettings } from "@/features/admin/settings/hooks";
import { ThresholdsForm } from "@/features/admin/settings/ThresholdsForm";
import { RiskWeightsForm } from "@/features/admin/settings/RiskWeightsForm";
import { PolicyForm } from "@/features/admin/settings/PolicyForm";
import { describeError } from "@/features/admin/ui/errors";
import { UsersPanel } from "@/features/admin/settings/UsersPanel";

const TABS = [
  { id: "thresholds", label: "Risk thresholds", icon: SlidersHorizontal },
  { id: "weights", label: "Risk weights", icon: Scale },
  { id: "policy", label: "Recovery policy", icon: ShieldAlert },
  { id: "users", label: "Users & roles", icon: Users },
] as const;
type TabId = (typeof TABS)[number]["id"];

function Loading() {
  return (
    <div role="status" aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading settings</span>
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}

export default function TenantSettings() {
  const [tab, setTab] = useState<TabId>("thresholds");
  const settings = useSettings();

  const errView = describeError(
    settings.error,
    "Only tenant admins can view or change settings.",
  );

  const body = (id: "thresholds" | "policy") =>
    settings.isLoading ? (
      <Loading />
    ) : settings.isError || !settings.data ? (
      <ErrorState
        title={errView.title}
        message={errView.message}
        correlationId={errView.correlationId}
        onRetry={errView.retryable ? () => settings.refetch() : undefined}
      />
    ) : id === "thresholds" ? (
      <ThresholdsForm settings={settings.data} />
    ) : (
      <PolicyForm settings={settings.data} />
    );

  return (
    <section className="space-y-5">
      <PageHeader
        title="Tenant Settings"
        description="Tune risk bands, recovery policy and who has access. Admin only."
      />
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as TabId)}
        className="space-y-5"
      >
        <TabsList aria-label="Settings sections">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="gap-2">
              <t.icon className="h-4 w-4" aria-hidden="true" />
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="thresholds" className="max-w-[720px]">{body("thresholds")}</TabsContent>
        <TabsContent value="weights" className="max-w-[720px]">
          <RiskWeightsForm />
        </TabsContent>
        <TabsContent value="policy" className="max-w-[720px]">{body("policy")}</TabsContent>
        <TabsContent value="users">
          <UsersPanel />
        </TabsContent>
      </Tabs>
    </section>
  );
}
