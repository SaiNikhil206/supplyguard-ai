import { useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ApiError } from '@/api/client';
import { ChartCard } from '@/components/patterns';
import { Badge, Input, Skeleton, Table, TBody, TD, TH, THead, toast, TR } from '@/components/ui';
import { useAuth } from '@/auth/AuthProvider';
import { AdminError } from '@/features/admin/ui/AdminError';
import { flattenDetails } from '@/features/admin/ui/errors';
import { SaveBar } from '@/features/admin/ui/SaveBar';
import { Switch } from '@/features/admin/ui/Switch';
import { CapabilityStateBadge } from './CapabilityState';
import { CAPABILITIES, CAPABILITY_LABEL, type AiLimits, type CapabilityId } from './api';
import { fmtInr, fmtInt, fmtPct } from './format';
import { useAiLimits, useCapabilityStateMap, useSaveAiLimits } from './hooks';
import {
  CAP_KEYS,
  CAP_LABEL,
  effectiveCap,
  limitStatus,
  pressureOf,
  toForm,
  toInput,
  validateForm,
  type CapKey,
  consumptionKey,
  type LimitStatus,
  type LimitsForm,
} from './limits';

const fmtCap = (key: CapKey, n: number) => (key === 'monthly_cost_cap_inr' ? fmtInr(n) : fmtInt(n));


function StatusBadge({ status, pct }: { status: LimitStatus; pct: number }) {
  if (status === 'stop') return <Badge tone="danger">At limit {fmtPct(pct)}</Badge>;
  if (status === 'alert') return <Badge tone="warning">Near limit {fmtPct(pct)}</Badge>;
  return <Badge tone="success">OK {fmtPct(pct)}</Badge>;
}

function LimitsEditor({ data, canEdit }: { data: AiLimits; canEdit: boolean }) {
  const initial = useMemo(() => toForm(data), [data]);
  const states = useCapabilityStateMap();
  const [form, setForm] = useState<LimitsForm>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveAiLimits();

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const pressure = pressureOf(data);

  const setDefault = (k: keyof LimitsForm['defaults'], v: string) => setForm((f) => ({ ...f, defaults: { ...f.defaults, [k]: v } }));
  const setOverride = (c: CapabilityId, k: CapKey, v: string) =>
    setForm((f) => ({ ...f, overrides: { ...f.overrides, [c]: { ...f.overrides[c], [k]: v } } }));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    const found = validateForm(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(toInput(form), {
      onSuccess: (saved) => {
        setForm(toForm(saved));
        toast.success('AI limits saved');
      },
      onError: (err) => {
        if (err instanceof ApiError && err.status === 400) setErrors(flattenDetails(err.details));
        toast.error(err instanceof Error ? err.message : 'Could not save limits');
      },
    });
  }

  const defaultField = (k: keyof LimitsForm['defaults'], label: string, suffix?: string, hint?: string) => {
    const err = errors[`defaults.${k}`];
    const id = `limit-default-${k}`;
    return (
      <div className="space-y-1.5">
        <label htmlFor={id} className="block text-sm font-medium leading-none">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            min={0}
            value={form.defaults[k]}
            disabled={!canEdit}
            invalid={!!err}
            aria-describedby={err ? `${id}-error` : undefined}
            onChange={(e) => setDefault(k, e.target.value)}
          />
          {suffix && <span className="shrink-0 whitespace-nowrap text-sm text-muted">{suffix}</span>}
        </div>
        {hint && !err && <p className="text-13 text-muted">{hint}</p>}
        {err && (
          <p id={`${id}-error`} role="alert" className="text-13 text-danger">
            {err}
          </p>
        )}
      </div>
    );
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {!canEdit && (
        <p role="status" className="rounded-lg border border-border bg-surface-2 px-4 py-3 text-sm text-muted">
          Read-only. Only admins can change AI limits.
        </p>
      )}

      <ChartCard title="Close to firing" description="Saved limits against consumption today and month to date">
        {pressure.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            All capabilities are within their limits.
          </p>
        ) : (
          <ul className="space-y-2" aria-label="Limits close to firing">
            {pressure.map((p) => (
              <li key={`${p.capability}-${p.key}`} className="flex flex-wrap items-center gap-2 text-sm">
                {p.status === 'stop' ? (
                  <ShieldAlert className="h-4 w-4 text-danger" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
                )}
                <span className="font-medium">{CAPABILITY_LABEL[p.capability]}</span>
                <span className="text-muted">{CAP_LABEL[p.key]}</span>
                <StatusBadge status={p.status} pct={p.pct} />
              </li>
            ))}
          </ul>
        )}
      </ChartCard>

      <ChartCard title="Tenant defaults" description="Apply to every capability unless it has an override below">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {defaultField('daily_token_cap', 'Daily token cap', 'tokens', '0 disables the cap')}
          {defaultField('monthly_token_cap', 'Monthly token cap', 'tokens', '0 disables the cap')}
          {defaultField('monthly_cost_cap_inr', 'Monthly cost cap', '₹', '0 disables the cap')}
          {defaultField('alert_threshold_pct', 'Alert threshold', '% of cap')}
          {defaultField('stop_threshold_pct', 'Stop threshold', '% of cap', 'Whole number, 1 to 100')}
        </div>
        <div className="mt-4">
          <Switch
            checked={form.enforcement === 'hard_stop'}
            onChange={canEdit ? (v) => setForm((f) => ({ ...f, enforcement: v ? 'hard_stop' : 'alert_only' })) : () => {}}
            label="Hard stop at the stop threshold"
            description={
              form.enforcement === 'hard_stop'
                ? 'AI runs are blocked once a cap reaches the stop threshold.'
                : 'Alert only: runs continue and admins are notified.'
            }
          />
        </div>
      </ChartCard>

      <ChartCard title="Per-capability overrides" description="Leave a field empty to inherit the tenant default; 0 disables that cap">
        <div className="overflow-x-auto">
          <Table aria-label="Per-capability overrides">
            <THead>
              <TR>
                <TH>Capability</TH>
                {CAP_KEYS.map((k) => (
                  <TH key={k} numeric>
                    {CAP_LABEL[k]}
                  </TH>
                ))}
                <TH>State</TH>
                <TH>Status</TH>
              </TR>
            </THead>
            <TBody>
              {CAPABILITIES.map((c) => {
                const worst = CAP_KEYS.map((k) =>
                  limitStatus(data.current[c][consumptionKey[k]], effectiveCap(data, c, k).value, data.defaults.alert_threshold_pct, data.defaults.stop_threshold_pct),
                ).sort((a, b) => b.pct - a.pct)[0];
                return (
                  <TR key={c}>
                    <TD className="font-medium">{CAPABILITY_LABEL[c]}</TD>
                    {CAP_KEYS.map((k) => {
                      const raw = form.overrides[c][k];
                      const err = errors[`overrides.${c}.${k}`];
                      const eff = effectiveCap(data, c, k);
                      const id = `limit-${c}-${k}`;
                      return (
                        <TD key={k} numeric className="min-w-44">
                          {canEdit ? (
                            <div className="space-y-1">
                              <Input
                                id={id}
                                className="text-right tabular-nums"
                                type="number"
                                inputMode="decimal"
                                min={0}
                                aria-label={`${CAPABILITY_LABEL[c]} ${CAP_LABEL[k]}`}
                                placeholder={`Default ${fmtCap(k, Number(form.defaults[k]) || data.defaults[k])}`}
                                value={raw}
                                invalid={!!err}
                                onChange={(e) => setOverride(c, k, e.target.value)}
                              />
                              {raw.trim() !== '' && !err && <Badge tone="primary">override</Badge>}
                              {err && (
                                <p role="alert" className="text-13 text-danger">
                                  {err}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-2 tabular-nums">
                              {fmtCap(k, eff.value)}
                              {eff.overridden ? <Badge tone="primary">override</Badge> : <span className="text-13 text-muted">default</span>}
                            </span>
                          )}
                        </TD>
                      );
                    })}
                    <TD>{states?.[c] ? <CapabilityStateBadge state={states[c].state} /> : <span className="text-muted">-</span>}</TD>
                    <TD>
                      <StatusBadge status={worst.status} pct={worst.pct} />
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      </ChartCard>

      {canEdit && <SaveBar dirty={dirty} saving={save.isPending} label="Save limits" onDiscard={() => { setForm(initial); setErrors({}); }} />}
    </form>
  );
}

export function LimitsTab() {
  const { hasRole } = useAuth();
  const q = useAiLimits();
  if (q.isError) return <AdminError error={q.error} refetch={q.refetch} forbidden="Only admins can view AI limits." />;
  if (q.isLoading || !q.data) {
    return (
      <div role="status" aria-busy="true" className="space-y-4">
        <span className="sr-only">Loading limits</span>
        <Skeleton className="h-40 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }
  // Remount the editor when the saved data changes so the form re-baselines.
  return <LimitsEditor data={q.data} canEdit={hasRole('ADMIN')} key={JSON.stringify([q.data.defaults, q.data.overrides])} />;
}
