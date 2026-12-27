import { useState } from "react";
import { FlaskConical, ShieldCheck } from "lucide-react";
import { ApiError } from "@/api/client";
import { useSuppliers } from "@/api/queries";
import { useWhatIf, type WhatIfRequest } from "@/api/whatif";
import { useAuth } from "@/auth/AuthProvider";
import { Alert, AlertDescription, AlertTitle, Badge, Button, Card, CardBody, CardDescription, CardHeader, CardTitle, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { WhatIfForm } from "@/features/whatif/WhatIfForm";
import { WhatIfResults } from "@/features/whatif/WhatIfResults";
import type { Preset } from "@/features/whatif/labels";

const INITIAL: WhatIfRequest = {
  supplier_id: "",
  event_type: "FACTORY_OUTAGE",
  duration_days: 7,
};

export default function WhatIfSimulator() {
  const { hasRole } = useAuth();
  const canRun = hasRole("ADMIN", "OPS_MANAGER", "PROCUREMENT_MANAGER");
  const suppliers = useSuppliers({ page_size: 100 });
  const mutation = useWhatIf();
  const [values, setValues] = useState<WhatIfRequest>(INITIAL);
  const list = suppliers.data?.results ?? [];

  const run = (v: WhatIfRequest) => mutation.mutate(v);

  function preset(p: Preset) {
    const first = list[0];
    if (!first) return;
    const v: WhatIfRequest = {
      supplier_id: first.id,
      ...p.patch,
    };
    setValues(v);
    run(v);
  }

  const err = mutation.error;

  return (
    <section className="space-y-5">
      <PageHeader
        title="What-if Simulator"
        description="Estimate the impact of a supplier disruption. Nothing is saved or sent to the ERP."
        actions={
          <Badge tone="success">
            <ShieldCheck aria-hidden="true" />
            Sandbox, no ERP writes
          </Badge>
        }
      />
      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="self-start xl:sticky xl:top-20">
          <CardHeader>
            <div>
              <CardTitle>Scenario</CardTitle>
              <CardDescription>Choose a supplier, an event and how long it lasts.</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="space-y-4">
            {suppliers.isError && (
              <Alert variant="destructive">
                <AlertTitle>Suppliers could not be loaded</AlertTitle>
                <AlertDescription>
                  <Button size="sm" variant="secondary" className="mt-1" onClick={() => void suppliers.refetch()}>
                    Retry
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            <WhatIfForm
              suppliers={list}
              suppliersLoading={suppliers.isLoading}
              values={values}
              onChange={setValues}
              onSubmit={run}
              onPreset={preset}
              running={mutation.isPending}
              canRun={canRun}
            />
          </CardBody>
        </Card>
        <div aria-live="polite" className="flex min-w-0 flex-col">
          {mutation.isPending && (
            <div data-testid="whatif-skeleton" className="space-y-5" aria-busy="true">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </div>
          )}
          {!mutation.isPending && err && (
            <Card>
              <ErrorState
                title="Simulation failed"
                message={err.message}
                correlationId={err instanceof ApiError ? (err.correlationId ?? undefined) : undefined}
                onRetry={() => mutation.variables && run(mutation.variables)}
              />
            </Card>
          )}
          {!mutation.isPending && !err && mutation.data && (
            <WhatIfResults
              result={mutation.data}
              supplierName={
                list.find((s) => s.id === mutation.data.scenario.supplier_id)?.name ?? mutation.data.scenario.supplier_id
              }
            />
          )}
          {mutation.isIdle && (
            <Card data-testid="whatif-idle" className="flex flex-1 flex-col items-center justify-center">
              <EmptyState
                icon={<FlaskConical />}
                title="No simulation yet"
                description="Choose a supplier and run the simulation, or start from a quick scenario."
              />
              <p className="max-w-md px-5 pb-8 text-center text-13 text-muted">
                For example, a 7-day factory outage shows the money at risk, the purchase orders that would arrive late, how many days the stock lasts and which option could cover the gap.
              </p>
            </Card>
          )}
        </div>
      </div>
    </section>
  );
}
