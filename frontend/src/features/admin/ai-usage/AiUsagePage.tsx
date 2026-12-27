import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, Segmented, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { BillingTab } from './BillingTab';
import { CapabilityStatusStrip } from './CapabilityState';
import { PRESETS, presetRange, type RangePreset } from './format';
import { LimitsTab } from './LimitsTab';
import { UsageTab, type RangeState } from './UsageTab';

const TABS = ['usage', 'billing', 'limits'] as const;
type TabId = (typeof TABS)[number];

const isTab = (v: string | null): v is TabId => !!v && (TABS as readonly string[]).includes(v);

/** AI Usage & Billing (R-16). Admin-only route; tab is kept in `?tab=usage|billing|limits`. Mock data until S-06. */
export function AiUsagePage() {
  const [params, setParams] = useSearchParams();
  const tab: TabId = isTab(params.get('tab')) ? (params.get('tab') as TabId) : 'usage';
  const [range, setRange] = useState<RangeState>(() => ({ preset: '30d', ...presetRange('30d') }));

  const onPreset = (preset: RangePreset) =>
    setRange((r) => (preset === 'custom' ? { ...r, preset } : { preset, ...presetRange(preset) }));

  return (
    <section className="space-y-5">
      <PageHeader
        title="AI Usage & Billing"
        description="Credits, cost and limits for AI capabilities across your tenant."
        meta={<span>Credits: <strong>1 credit = 1,000 tokens</strong></span>}
      />
      <CapabilityStatusStrip />
      <Tabs
        value={tab}
        onValueChange={(v) =>
          setParams(
            (prev) => {
              const next = new URLSearchParams(prev);
              next.set('tab', v);
              return next;
            },
            { replace: true },
          )
        }
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList aria-label="AI usage sections" className="min-w-0 sm:flex-1">
            <TabsTrigger value="usage">Usage</TabsTrigger>
            <TabsTrigger value="billing">Credits &amp; Billing</TabsTrigger>
            <TabsTrigger value="limits">Limits</TabsTrigger>
          </TabsList>
          {tab === 'usage' && (
            <Segmented aria-label="Date range" className="self-start sm:self-auto" value={range.preset} onValueChange={onPreset} items={PRESETS.map((x) => ({ value: x.id, label: x.label }))} />
          )}
        </div>
        <TabsContent value="usage" className="mt-5">
          <UsageTab range={range} onRange={setRange} />
        </TabsContent>
        <TabsContent value="billing" className="mt-5">
          <BillingTab />
        </TabsContent>
        <TabsContent value="limits" className="mt-5">
          <LimitsTab />
        </TabsContent>
      </Tabs>
    </section>
  );
}

export default AiUsagePage;
