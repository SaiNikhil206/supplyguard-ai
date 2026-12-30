import { Info, Link2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { RiskLevel } from '@/api/types';
import { BarList } from '@/components/patterns';
import { Badge, Card, ErrorState, Progress, SeverityBadge, Skeleton } from '@/components/ui';
import { describeError } from '@/features/admin/ui/errors';
import { dayLabel, dayTimeLabel } from '@/features/suppliers/detail/dates';
import { FACTOR_LABEL, useRiskScore, useRiskScoreHistory, type RiskFactor, type RiskScoreRow, type SupplierRiskScore } from './api';

/** Names of the inputs as a reader says them. Unknown ones fall back to the raw name in words. */
const INPUT_LABEL: Record<string, string> = {
  on_time_delivery_pct: 'on-time delivery rate',
  avg_delay_days: 'average delay in days',
  disruptions_12m: 'disruptions in the last 12 months',
  max_severity_12m: 'worst severity in the last 12 months',
  single_source_items: 'single-source items',
  total_items: 'ordered items',
  country_risk_index: 'country risk index',
  port_dependency_pct: 'port dependency',
  quality_pass_pct: 'quality pass rate',
  defect_ppm: 'defect rate',
};
const inputName = (key: string) => INPUT_LABEL[key] ?? key.replace(/_/g, ' ');
const fmt1 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const LEVEL_WORD: Record<RiskLevel, string> = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High', CRITICAL: 'Critical' };
/** The level stored with the supplier. It is a rating, not the outcome of the calculation. */
const rating = (level?: RiskLevel) => (level ? `Rated ${LEVEL_WORD[level]} in the supplier data. ` : '');

/** Score history as a tiny line chart. Gaps (null scores) break the line. Oldest to newest, left to right. */
export function Sparkline({ rows }: { rows: RiskScoreRow[] }) {
  const pts = [...rows].reverse();
  const W = 160;
  const H = 36;
  const step = pts.length > 1 ? W / (pts.length - 1) : 0;
  const y = (v: number) => H - 3 - (v / 100) * (H - 6);
  let d = '';
  let pen = false;
  pts.forEach((p, i) => {
    if (p.score === null) {
      pen = false;
      return;
    }
    d += `${pen ? 'L' : 'M'}${(i * step).toFixed(1)} ${y(p.score).toFixed(1)} `;
    pen = true;
  });
  const scored = pts.filter((p) => p.score !== null);
  const label = scored.length
    ? `Score history, ${pts.length} points: from ${scored[0].score} to ${scored[scored.length - 1].score}`
    : `Score history, ${pts.length} points: no confident scores yet`;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${H}`} className="h-9 w-40 text-primary" data-testid="risk-sparkline">
      {d ? <path d={d} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" /> : null}
    </svg>
  );
}

function factorFacts(f: RiskFactor): string {
  const facts = [`Weight ${f.weight}%`, f.value === null ? 'no data' : `value ${f.value} of 100`, `evidence ${f.evidence_coverage_pct}%`];
  if (f.missing_inputs.length) facts.push(`missing ${f.missing_inputs.map(inputName).join(' and ')}`);
  return facts.join(', ');
}

function Factors({ r }: { r: SupplierRiskScore }) {
  // Without a score the contributions stay hidden; the bars then show how much evidence there is.
  const scored = r.score !== null;
  return (
    <div data-testid="factor-table" className="space-y-3">
      <h3 className="text-sm font-semibold">{scored ? 'What drives the score' : 'Evidence by factor'}</h3>
      <BarList
        aria-label="Risk score factors"
        className="h-auto"
        items={r.factors.map((f) => ({
          id: f.key,
          label: FACTOR_LABEL[f.key],
          value: scored ? f.contribution : f.evidence_coverage_pct,
          display: f.value === null ? 'No data' : scored ? `${fmt1(f.contribution)} points` : `${f.evidence_coverage_pct}%`,
          hint: factorFacts(f),
        }))}
      />
    </div>
  );
}

function ScoreHistory({ rows }: { rows: RiskScoreRow[] }) {
  const scored = rows.filter((r) => r.score !== null);
  if (scored.length === 0) return null;
  if (scored.length === 1)
    return (
      <p className="text-13 text-muted">
        Only one score so far: {scored[0].score} on {dayLabel(scored[0].computed_at)}.
      </p>
    );
  return (
    <div className="space-y-1">
      <p className="text-13 text-muted">Score history</p>
      <Sparkline rows={rows} />
    </div>
  );
}

function Facts({ r }: { r: SupplierRiskScore }) {
  return (
    <dl className="grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-1 text-13">
      <dt className="text-muted">Evidence coverage</dt>
      <dd className="tabular-nums">{r.evidence_coverage_pct}%</dd>
      <dt className="text-muted">Formula version</dt>
      <dd data-testid="formula-version">{r.formula_version}</dd>
      {r.delta_30d !== null && (
        <>
          <dt className="text-muted">30-day change</dt>
          <dd className="tabular-nums">
            {r.delta_30d > 0 ? '+' : ''}
            {r.delta_30d}
            {r.rising ? ' (rising)' : ''}
          </dd>
        </>
      )}
    </dl>
  );
}

function Note({ title, testId, role, children }: { title: string; testId: string; role?: 'status'; children: ReactNode }) {
  return (
    <div role={role} data-testid={testId} className="space-y-2 rounded-lg border border-border bg-surface-2 px-4 py-3">
      <p className="flex items-center gap-2 font-semibold">
        <Info className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
        {title}
      </p>
      {children}
    </div>
  );
}

function Scored({ r, score, level, history }: { r: SupplierRiskScore; score: number; level?: RiskLevel; history: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div
          role="meter"
          aria-label="Risk score"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={score}
          aria-valuetext={`${score} out of 100`}
          className="flex items-center gap-3"
        >
          <span className="text-5xl font-semibold tabular-nums leading-none" data-testid="risk-score-value">
            {score}
          </span>
          <span className="space-y-1">
            <span className="block text-13 text-muted">out of 100</span>
            {r.band && <SeverityBadge severity={r.band} />}
          </span>
        </div>
        {history}
        <Facts r={r} />
      </div>
      {level && <p className="text-13 text-muted">{rating(level)}</p>}
    </div>
  );
}

function Unscored({ r, level }: { r: SupplierRiskScore; level?: RiskLevel }) {
  return (
    <>
      <Note title="Insufficient evidence" testId="insufficient-evidence" role="status">
        <p className="text-muted">
          {rating(level)}No calculated score yet, because{' '}
          {r.insufficient_evidence
            ? `only ${r.evidence_coverage_pct}% of the evidence is available, less than your workspace requires.`
            : 'there is no data for any factor.'}
        </p>
        {r.missing_inputs.length > 0 && (
          <p>
            <span className="font-medium">Missing: </span>
            <span className="text-muted">
              {r.missing_inputs.map((m, i) => (
                <span key={m}>
                  {i > 0 && ', '}
                  <span>{inputName(m)}</span>
                </span>
              ))}
            </span>
          </p>
        )}
      </Note>
      <div className="space-y-2">
        <Facts r={r} />
        <Progress aria-label="Evidence coverage" value={r.evidence_coverage_pct} />
      </div>
    </>
  );
}

function Skeletons() {
  return (
    <div role="status" aria-busy="true" className="space-y-4">
      <span className="sr-only">Loading risk score</span>
      <Skeleton className="h-12 w-40" />
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}

/** FR-04 risk score panel for the supplier detail page. */
export function RiskScorePanel({ supplierId, level }: { supplierId: string; level?: RiskLevel }) {
  const q = useRiskScore(supplierId);
  const history = useRiskScoreHistory(supplierId);
  const r = q.data;

  let body;
  if (q.isLoading) body = <Skeletons />;
  else if (q.isError || !r) {
    const v = describeError(q.error, 'You do not have access to risk scores.');
    body = <ErrorState title={v.title} message={v.message} correlationId={v.correlationId} onRetry={v.retryable ? () => q.refetch() : undefined} />;
  } else if (r.factors.length === 0) {
    body = (
      <Note title="Not yet scored" testId="not-yet-scored">
        <p className="text-muted">{rating(level)}No score has been computed for this supplier yet. It appears here after the next scoring run.</p>
      </Note>
    );
  } else {
    const singleSource = r.single_source_items.filter((i) => i.alternate_count === 0);
    body = (
      <>
        {r.score === null ? (
          <>
            <Unscored r={r} level={level} />
            <ScoreHistory rows={history.data ?? []} />
          </>
        ) : (
          <Scored r={r} score={r.score} level={level} history={<ScoreHistory rows={history.data ?? []} />} />
        )}
        {singleSource.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone="neutral">
              <Link2 aria-hidden="true" />
              Single source
            </Badge>
            <span className="text-muted">
              {singleSource.length} item{singleSource.length === 1 ? '' : 's'} with no alternate supplier
            </span>
          </p>
        )}
        <Factors r={r} />
        <p className="mt-auto max-w-[68ch] text-13 text-muted">
          Deterministic score from five weighted factors. Factors without data are left out and the remaining weights are rescaled.
        </p>
      </>
    );
  }

  return (
    <Card className="h-full">
      <section aria-labelledby="risk-score-heading" className="flex h-full flex-col gap-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 id="risk-score-heading" className="text-base font-semibold">
            Risk score
          </h2>
          {r?.computed_at && r.factors.length > 0 && <p className="text-13 text-muted">Calculated {dayTimeLabel(r.computed_at)}</p>}
        </div>
        {body}
      </section>
    </Card>
  );
}
