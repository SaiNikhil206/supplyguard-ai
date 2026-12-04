import { useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState, Field, Input, Skeleton, toast, Button } from "@/components/ui";
import {
  FACTOR_KEYS,
  FACTOR_LABEL,
  useRiskWeights,
  useSaveRiskWeights,
  validateWeights,
  type FactorKey,
  type RiskWeights,
} from "@/features/suppliers/riskScore/api";
import { describeError, flattenDetails } from "../ui/errors";

type Form = Record<FactorKey, string>;

function Editor({ data, canEdit }: { data: RiskWeights; canEdit: boolean }) {
  const initial: Form = Object.fromEntries(
    FACTOR_KEYS.map((k) => [k, String(data.weights[k])]),
  ) as Form;
  const [form, setForm] = useState<Form>(initial);
  const [threshold, setThreshold] = useState(String(data.evidence_coverage_threshold));
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const save = useSaveRiskWeights();

  const v = validateWeights(form, threshold);
  const dirty = FACTOR_KEYS.some((k) => form[k] !== initial[k]) || threshold !== String(data.evidence_coverage_threshold);
  const err = (k: string) => serverErrors[`weights.${k}`] ?? v.errors[k];
  const sumErr = v.errors.sum ?? serverErrors.weights;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setServerErrors({});
    if (!canEdit || !v.ok) return;
    save.mutate(
      {
        weights: Object.fromEntries(FACTOR_KEYS.map((k) => [k, Number(form[k])])) as RiskWeights["weights"],
        evidence_coverage_threshold: Number(threshold),
      },
      {
        onSuccess: () => toast.success("Risk weights saved"),
        onError: (e2) => {
          if (e2 instanceof ApiError && e2.status === 400) setServerErrors(flattenDetails(e2.details));
          else toast.error(e2 instanceof Error ? e2.message : "Could not save risk weights");
        },
      },
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Risk weights" className="space-y-5">
      {!canEdit && (
        <p className="rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm">
          Read-only. Only admins can change risk weights.
        </p>
      )}
      <div className="space-y-5 rounded-2xl border border-border/60 bg-card/80 p-5 shadow-sm">
        <div>
          <h2 className="text-base font-semibold">Supplier risk score weights</h2>
          <p className="text-sm text-muted">
            Five factors, each 0 to 100, adding up to exactly 100. Saving stamps a new formula version on later scores.
            Past scores are not rewritten. Current version: {data.formula_version ?? "rs-1"}.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FACTOR_KEYS.map((k) => (
            <Field key={k} label={`${FACTOR_LABEL[k]} weight (%)`} error={err(k)}>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={form[k]}
                readOnly={!canEdit}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
              />
            </Field>
          ))}
        </div>
        <p
          data-testid="weights-sum"
          role="status"
          className={`text-sm font-medium tabular-nums ${sumErr ? "text-red-700 dark:text-red-300" : "text-foreground"}`}
        >
          Total: {v.sum} / 100
          {sumErr ? ` - ${sumErr}` : ""}
        </p>
        <div className="max-w-xs">
          <Field
            label="Evidence coverage threshold (%)"
            hint="Below this coverage a supplier shows Insufficient evidence instead of a score."
            error={v.errors.evidence_coverage_threshold ?? serverErrors.evidence_coverage_threshold}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              value={threshold}
              readOnly={!canEdit}
              onChange={(e) => setThreshold(e.target.value)}
            />
          </Field>
        </div>
      </div>
      {canEdit && (
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={!dirty || !v.ok || save.isPending}>
            Save risk weights
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!dirty}
            onClick={() => {
              setForm(initial);
              setThreshold(String(data.evidence_coverage_threshold));
              setServerErrors({});
            }}
          >
            Discard
          </Button>
        </div>
      )}
    </form>
  );
}

/** Settings tab "Risk weights" (FR-04). ADMIN edits; PROCUREMENT_MANAGER and others see it read-only (or a 403 state). */
export function RiskWeightsForm() {
  const { hasRole } = useAuth();
  const q = useRiskWeights();
  if (q.isLoading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">Loading risk weights</span>
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }
  if (q.isError || !q.data) {
    const v = describeError(q.error, "Only admins and procurement managers can view risk weights.");
    return <ErrorState title={v.title} message={v.message} correlationId={v.correlationId} onRetry={v.retryable ? () => q.refetch() : undefined} />;
  }
  // key on version so the form re-initialises after a successful save
  return <Editor key={q.data.formula_version} data={q.data} canEdit={hasRole("ADMIN")} />;
}
