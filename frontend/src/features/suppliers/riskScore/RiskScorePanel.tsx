import { Info, Link2 } from 'lucide-react';
import { Badge, ErrorState, SeverityBadge, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { describeError } from '@/features/admin/ui/errors';
import { FACTOR_LABEL, useRiskScore, useRiskScoreHistory, type RiskScoreRow, type SupplierRiskScore } from './api';

const pretty = (s: string) => s.replace(/_/g, ' ');
const fmt1 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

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

function InsufficientEvidence({ r }: { r: SupplierRiskScore }) {
  return (
    <div role="status" data-testid="insufficient-evidence" className="space-y-2 rounded-xl border border-border bg-surface-2 p-4">
      <p className="flex items-center gap-2 text-base font-semibold">
        <Info className="h-4 w-4 text-muted" aria-hidden="true" />
        Insufficient evidence
      </p>
      <p className="text-sm text-muted">
        Evidence coverage is {r.evidence_coverage_pct}%, below the tenant threshold, so no score is shown. A score built on this little data would look more
        certain than it is.
      </p>
      {r.missing_inputs.length > 0 && (
        <div className="text-sm">
          <p className="font-medium">Missing inputs</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {r.missing_inputs.map((m) => (
              <li key={m}>
                <Badge tone="neutral" size="sm">
                  {pretty(m)}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NotYetScored() {
  return (
    <div data-testid="not-yet-scored" className="space-y-1 rounded-xl border border-border bg-surface-2 p-4">
      <p className="flex items-center gap-2 text-base font-semibold">
        <Info className="h-4 w-4 text-muted" aria-hidden="true" />
        Not yet scored
      </p>
      <p className="text-sm text-muted">No score has been computed for this supplier yet. It appears here after the next scoring run.</p>
    </div>
  );
}

function Skeletons() {
  return (
    <div role="status" aria-busy="true" className="space-y-3">
      <span className="sr-only">Loading risk score</span>
      <Skeleton className="h-24 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}

/** FR-04 risk score panel for the supplier detail page. Severity colour is used on the band only. */
export function RiskScorePanel({ supplierId }: { supplierId: string }) {
  const q = useRiskScore(supplierId);
  const history = useRiskScoreHistory(supplierId);
  const r = q.data;

  let body;
  if (q.isLoading) body = <Skeletons />;
  else if (q.isError || !r) {
    const v = describeError(q.error, 'You do not have access to risk scores.');
    body = <ErrorState title={v.title} message={v.message} correlationId={v.correlationId} onRetry={v.retryable ? () => q.refetch() : undefined} />;
  } else if (r.factors.length === 0) {
    body = <NotYetScored />;
  } else {
    const singleSource = r.single_source_items.filter((i) => i.alternate_count === 0);
    body = (
      <>
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          {r.insufficient_evidence ? (
            <div className="min-w-0 flex-1">
              <InsufficientEvidence r={r} />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-5xl font-semibold tabular-nums leading-none" data-testid="risk-score-value">
                {r.score ?? 'Not available'}
              </span>
              <div className="space-y-1">
                <span className="block text-xs text-muted">out of 100</span>
                {r.band && <SeverityBadge severity={r.band} />}
              </div>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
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
          {history.data && history.data.length > 1 && (
            <div className="space-y-1">
              <p className="text-xs text-muted">Score history</p>
              <Sparkline rows={history.data} />
            </div>
          )}
        </div>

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

        <Table aria-label="Risk score factors" data-testid="factor-table">
          <THead>
            <TR>
              <TH>Factor</TH>
              <TH className="text-right">Weight</TH>
              <TH className="text-right">Value</TH>
              <TH className="text-right">Contribution</TH>
              <TH className="text-right">Evidence</TH>
              <TH>Missing inputs</TH>
            </TR>
          </THead>
          <TBody>
            {r.factors.map((f) => (
              <TR key={f.key}>
                <TD className="font-medium">{FACTOR_LABEL[f.key]}</TD>
                <TD className="text-right tabular-nums">{f.weight}%</TD>
                <TD className="text-right tabular-nums">{f.value === null ? 'No data' : f.value}</TD>
                <TD className="text-right tabular-nums">{f.value === null || r.insufficient_evidence ? '-' : fmt1(f.contribution)}</TD>
                <TD className="text-right tabular-nums">{f.evidence_coverage_pct}%</TD>
                <TD className="text-muted">{f.missing_inputs.length ? f.missing_inputs.map(pretty).join(', ') : 'None'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
        <p className="text-xs text-muted">
          Deterministic score from five weighted factors. Factors without data are left out and the remaining weights are rescaled.
        </p>
      </>
    );
  }

  return (
    <section aria-labelledby="risk-score-heading" className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
      <h2 id="risk-score-heading" className="text-base font-semibold">
        Risk score
      </h2>
      {body}
    </section>
  );
}
