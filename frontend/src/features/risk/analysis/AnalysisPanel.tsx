import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import type { AffectedEntityType, EvidenceRef, RiskAnalysis, RiskCaseState } from '../../../api/types';
import { Badge, EvidenceTag, SeverityBadge, Spinner } from '../../../components/ui';
import { plainText } from '../../../lib/caseText';

export interface AnalysisPanelProps {
  analysis: RiskAnalysis | null;
  status?: RiskCaseState;
}

const ENTITY_LABEL: Record<AffectedEntityType, string> = {
  PO: 'Purchase orders',
  SUPPLIER: 'Suppliers',
  ITEM: 'Items',
  SHIPMENT: 'Shipments',
  LOCATION: 'Locations',
};
const ENTITY_ORDER: AffectedEntityType[] = ['PO', 'SUPPLIER', 'ITEM', 'SHIPMENT', 'LOCATION'];

const chipCls =
  'inline-flex items-center rounded-md border border-border bg-surface-2/60 px-2 py-0.5 font-mono text-xs';

function EntityRef({ id, link }: { id: string; link: boolean }) {
  return link ? (
    <Link to={`/suppliers/${encodeURIComponent(id)}`} className="inline-flex min-h-6 items-center font-mono text-primary underline underline-offset-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {id}
    </Link>
  ) : (
    <span className="font-mono">{id}</span>
  );
}

function ScoreMeter({ score }: { score: number }) {
  const pct = Math.max(0, Math.min(100, score));
  const R = 40;
  const C = 2 * Math.PI * R;
  const arc = C * 0.75; // 270 degree gauge
  const color = pct >= 80 ? 'stroke-sev-critical' : pct >= 60 ? 'stroke-sev-high' : pct >= 35 ? 'stroke-sev-medium' : 'stroke-sev-low';
  return (
    <div className="flex items-center gap-3">
      <div
        role="meter"
        aria-labelledby="risk-score-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${pct} out of 100`}
        className="relative h-28 w-28 shrink-0"
      >
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          {/* Rotate inside the drawing: a rotated <svg> box sticks out of the card. */}
          <g transform="rotate(135 50 50)">
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="9" strokeLinecap="round" className="stroke-border" strokeDasharray={`${arc} ${C}`} />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="9"
            strokeLinecap="round"
            className={clsx(color, 'transition-all duration-700 ease-out motion-reduce:transition-none')}
            strokeDasharray={`${(arc * pct) / 100} ${C}`}
          />
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold tabular-nums leading-none">{score}</span>
          <span className="text-xs text-muted">of 100</span>
        </div>
      </div>
      <span id="risk-score-label" className="text-xs font-medium text-muted">
        Risk score
      </span>
    </div>
  );
}

function Group({
  title,
  count,
  children,
  className,
}: {
  title: string;
  count: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={className}>
      <h3 className="mb-2 text-sm font-semibold">
        {title} <span className="font-normal text-muted">({count})</span>
      </h3>
      {children}
    </section>
  );
}

function EvidenceRow({ e }: { e: EvidenceRef }) {
  const missing = e.value === null;
  return (
    <tr className="border-t border-border align-top max-sm:grid max-sm:grid-cols-2">
      <td className="px-2 py-1.5">
        <Badge>{e.source}</Badge>
      </td>
      <td className="px-2 py-1.5 font-mono text-xs">
        <EntityRef id={e.entity} link={e.entity.startsWith('SUP-')} />
        {(e.item_id || e.location_id) && (
          <div className="text-muted">
            {e.item_id && <span>item {e.item_id} </span>}
            {e.location_id && <span>at {e.location_id}</span>}
          </div>
        )}
      </td>
      <td className="break-all px-2 py-1.5 font-mono text-xs">{e.field}</td>
      <td className="break-all px-2 py-1.5 font-mono text-xs">
        {missing ? (
          <span className="inline-flex items-center gap-1.5">
            <span className="italic text-danger">missing</span>
            <EvidenceTag kind="MISSING_DATA" />
          </span>
        ) : (
          String(e.value)
        )}
      </td>
    </tr>
  );
}

export function AnalysisPanel({ analysis, status }: AnalysisPanelProps) {
  if (!analysis) {
    if (status === 'RECEIVED' || status === 'ANALYZING') {
      return (
        <div className="flex items-center gap-3 text-sm text-muted">
          <Spinner size="sm" label="Analysis in progress" />
          <span>AI analysis in progress…</span>
        </div>
      );
    }
    return (
      <p role="status" className="text-sm text-muted">
        Analysis pending: the risk analysis has not arrived for this case yet. Recovery options, if any, are listed under Recommendations.
      </p>
    );
  }

  const a = analysis;
  const none = <p className="text-sm text-muted">None reported</p>;
  const byType = ENTITY_ORDER.map((t) => ({ t, items: a.affected_entities.filter((x) => x.type === t) })).filter(
    (g) => g.items.length > 0,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <ScoreMeter score={a.risk_score} />
        <div className="min-w-0 flex-1 basis-64 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={a.risk_level} />
            <Badge tone={a.confidence === 'LOW' ? 'warning' : 'neutral'}>
              {a.confidence === 'LOW' && <span aria-hidden="true">⚠</span>}
              {a.confidence.charAt(0) + a.confidence.slice(1).toLowerCase()} confidence
            </Badge>
          </div>
          <p className="max-w-[68ch] text-sm">{plainText(a.summary)}</p>
        </div>
      </div>

      <div className="grid items-start gap-5 border-t border-border pt-4 xl:grid-cols-2">
        <Group title="Facts" count={a.facts.length}>
          {a.facts.length === 0 ? (
            none
          ) : (
            <ul className="space-y-2">
              {a.facts.map((f, i) => (
                <li key={i} className="flex flex-wrap items-start gap-2 text-sm">
                  <EvidenceTag kind="FACT" />
                  <span className="min-w-0 flex-1 basis-48">{plainText(f)}</span>
                </li>
              ))}
            </ul>
          )}
        </Group>

        <div className="space-y-5">
          <Group title="Estimates" count={a.estimates.length}>
            {a.estimates.length === 0 ? (
              none
            ) : (
              <ul className="space-y-2">
                {a.estimates.map((e, i) => (
                  <li key={i} className="flex flex-wrap items-start gap-2 text-sm">
                    <EvidenceTag kind="ESTIMATE" />
                    <span className="min-w-0 flex-1 basis-48">
                      {plainText(e.statement)}
                      <span className="block text-13 text-muted">Basis: {e.basis}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Group>

          <Group title="Assumptions" count={a.assumptions.length}>
            {a.assumptions.length === 0 ? (
              none
            ) : (
              <ul className="space-y-2">
                {a.assumptions.map((s, i) => (
                  <li key={i} className="flex flex-wrap items-start gap-2 text-sm">
                    <EvidenceTag kind="ASSUMPTION" />
                    <span className="min-w-0 flex-1 basis-48">{plainText(s)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Group>
        </div>
      </div>

      <Group title="Missing data" count={a.missing_data.length} className="border-t border-border pt-4">
        {a.missing_data.length === 0 ? (
          <p className="text-sm text-muted">No data gaps reported</p>
        ) : (
          <>
            <p className="mb-2 text-13 text-muted">The analysis was made without these. The AI did not have:</p>
            <ul className="space-y-2">
              {a.missing_data.map((m, i) => (
                <li key={i} className="flex flex-wrap items-start gap-2 text-sm">
                  <EvidenceTag kind="MISSING_DATA" />
                  <span className="min-w-0 flex-1 basis-48">{plainText(m)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Group>

      <section aria-label="Affected entities">
        <h3 className="mb-2 text-sm font-semibold">
          Affected entities <span className="font-normal text-muted">({a.affected_entities.length})</span>
        </h3>
        {byType.length === 0 ? (
          none
        ) : (
          <div className="space-y-2">
            {byType.map(({ t, items }) => (
              <div key={t} className="flex flex-wrap items-center gap-2">
                <span className="w-32 text-xs text-muted">{ENTITY_LABEL[t]}</span>
                <ul className="flex flex-wrap gap-1.5">
                  {items.map((x) => (
                    <li key={x.id} className={chipCls}>
                      <EntityRef id={x.id} link={t === 'SUPPLIER'} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-label="Evidence">
        <h3 className="mb-2 text-sm font-semibold">
          Evidence <span className="font-normal text-muted">({a.evidence.length})</span>
        </h3>
        {a.evidence.length === 0 ? (
          none
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-xs text-muted max-sm:sr-only">
                <tr>
                  <th scope="col" className="px-2 py-1.5 font-medium">Source</th>
                  <th scope="col" className="px-2 py-1.5 font-medium">Entity</th>
                  <th scope="col" className="px-2 py-1.5 font-medium">Field</th>
                  <th scope="col" className="px-2 py-1.5 font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {a.evidence.map((e, i) => (
                  <EvidenceRow key={i} e={e} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
