import type { ReactNode } from 'react';
import { ArrowLeftRight, CircleHelp, Crown, Database, Sparkles, TriangleAlert } from 'lucide-react';
import { Badge, EvidenceTag, Money } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { EvidenceRef, Recommendation } from '@/api/types';
import { missingEstimateReasons, unsupportedReason } from '@/features/approvals/format';
import { plainText } from '@/lib/caseText';
import { OPTION_TYPE_LABEL, daysLabel, describeAction, isRecommended } from './format';

function Metric({ label, children, large }: { label: string; children: ReactNode; large?: boolean }) {
  return (
    <div className="min-w-0 bg-card px-4 py-2.5">
      <dt className="text-13 text-muted">{label}</dt>
      <dd className={cn('font-semibold tabular-nums', large && 'text-xl tracking-[-0.01em]')}>{children}</dd>
    </div>
  );
}

const NotAvailable = () => <span className="text-13 font-normal text-muted">Not available</span>;

function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="text-13 font-medium text-muted">{title}</h4>
      {children}
    </section>
  );
}

function IconList({ icon, items }: { icon: ReactNode; items: string[] }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <span aria-hidden="true" className="mt-0.5 shrink-0 text-muted [&_svg]:h-4 [&_svg]:w-4">
            {icon}
          </span>
          <span className="min-w-0 break-words">{t}</span>
        </li>
      ))}
    </ul>
  );
}

function Steps({ items }: { items: string[] }) {
  return (
    <ol className="mt-2 space-y-2">
      {items.map((t, i) => (
        <li key={t} className="flex gap-2.5">
          <span aria-hidden="true" className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold">
            {i + 1}
          </span>
          <span className="min-w-0 break-words">{t}</span>
        </li>
      ))}
    </ol>
  );
}

function Evidence({ items }: { items: EvidenceRef[] }) {
  if (items.length === 0) return <p className="mt-2 text-13 text-muted">No evidence attached.</p>;
  return (
    <ul className="mt-2 space-y-2">
      {items.map((e, i) => (
        <li key={i} className="flex gap-2.5">
          <Database aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          <span className="min-w-0 break-words">
            {e.source}, {e.entity} <span className="font-mono text-xs text-muted">{e.field}</span>{' '}
            {e.value === null ? <em>missing</em> : <span className="font-medium">{String(e.value)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Why an option cannot be approved, in full contrast. */
function Blocked({ reasons }: { reasons: string[] }) {
  return (
    <div role="note" className="flex gap-2.5 rounded-md border border-warning-line bg-warning-soft px-3 py-2.5 text-13">
      <TriangleAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
      <div className="min-w-0">
        <p className="font-semibold">Cannot be approved yet</p>
        <ul>
          {reasons.map((r) => (
            <li key={r} className="break-words">
              {plainText(r)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Data the estimate was made without. A warning only: it does not block approval. */
function Gaps({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h4 className="flex items-center gap-1.5 text-13 font-medium text-muted">
        <TriangleAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-warning" />
        Data gaps
      </h4>
      <ul className="mt-2 space-y-1">
        {items.map((g) => (
          <li key={g} className="flex gap-2.5">
            <EvidenceTag kind="MISSING_DATA" iconOnly className="mt-0.5" />
            <span className="min-w-0 break-words">{plainText(g)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function OptionCard({ rec, className }: { rec: Recommendation; className?: string }) {
  const blocked = unsupportedReason(rec) !== null;
  const reasons = rec.unsupported_reasons?.length
    ? rec.unsupported_reasons.map((r) => r.message)
    : rec.unsupported
      ? ['The data does not support an estimate for this option.']
      : missingEstimateReasons(rec);
  const top = isRecommended(rec);
  const label = OPTION_TYPE_LABEL[rec.option_type];

  const metrics = (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border">
      <Metric label="Lead time" large={top}>
        {rec.estimated_lead_time_days === null ? <NotAvailable /> : daysLabel(rec.estimated_lead_time_days)}
      </Metric>
      <Metric label="Extra cost" large={top}>
        {rec.estimated_cost_delta === null ? <NotAvailable /> : <Money value={rec.estimated_cost_delta} />}
      </Metric>
    </dl>
  );
  const steps = rec.action_steps.length > 0 && (
    <Sub title="What happens">
      <Steps items={rec.action_steps} />
    </Sub>
  );
  const tradeOffs = rec.trade_offs.length > 0 && (
    <Sub title="Trade-offs">
      <IconList icon={<ArrowLeftRight />} items={rec.trade_offs} />
    </Sub>
  );
  const assumptions = rec.assumptions.length > 0 && (
    <Sub title="Assumptions">
      <IconList icon={<CircleHelp />} items={rec.assumptions} />
    </Sub>
  );
  const evidence = (
    <Sub title="Evidence">
      <Evidence items={rec.evidence} />
    </Sub>
  );

  return (
    <article
      aria-label={`Option ${rec.rank}: ${label}`}
      data-rank={rec.rank}
      className={cn(
        'flex min-w-0 flex-col rounded-lg border border-border bg-card shadow-soft',
        top && 'border-primary ring-4 ring-primary/10',
        className,
      )}
    >
      <header className="flex items-start gap-3 px-5 pt-4">
        <span
          aria-hidden="true"
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-sm font-semibold',
            top ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-muted',
          )}
        >
          {top ? <Crown className="h-5 w-5" /> : rec.rank}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cn('font-semibold', top ? 'text-lg' : 'text-base')}>{label}</h3>
            {top && (
              <Badge tone="primary">
                <Sparkles aria-hidden="true" />
                Recommended
              </Badge>
            )}
          </div>
          <p className="break-words text-muted">{describeAction(rec)}</p>
        </div>
      </header>

      {top ? (
        <div className="grid flex-1 gap-x-8 gap-y-5 px-5 pb-4 pt-4 text-sm lg:grid-cols-2">
          <div className="min-w-0 space-y-5">
            {metrics}
            <Gaps items={rec.data_gaps} />
            {steps}
          </div>
          <div className="min-w-0 space-y-5">
            {tradeOffs}
            {assumptions}
            {evidence}
          </div>
        </div>
      ) : (
        <div className="flex-1 space-y-4 px-5 pb-4 pt-4 text-sm">
          {metrics}
          {blocked && <Blocked reasons={reasons} />}
          <Gaps items={rec.data_gaps} />
          {steps}
          {tradeOffs}
        </div>
      )}

      {top ? (
        <p className="border-t border-border px-5 py-3 text-13 text-muted">{rec.id}</p>
      ) : (
        <details className="group border-t border-border px-5 py-1.5 text-sm">
          <summary className="flex min-h-8 cursor-pointer flex-wrap items-center justify-between gap-2 rounded-sm text-13 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11">
            <span className="text-muted">{rec.id}</span>
            <span className="font-medium text-primary group-open:underline">Evidence and assumptions</span>
          </summary>
          <div className="space-y-4 pb-3 pt-2">
            {assumptions}
            {evidence}
          </div>
        </details>
      )}
    </article>
  );
}
