import { Link } from 'react-router-dom';
import { Badge, type BadgeTone } from '@/components/ui';
import { useDocuments, useLifecycleSuppliers, useScorecard } from '@/features/lifecycle/api';
import { DOC_LABEL, documentCheck, sortDocumentsByUrgency, STAGE_LABEL } from '@/features/lifecycle/logic';
import type { DocumentStatus, LifecycleSupplier } from '@/features/lifecycle/types';
import { dayLabel } from './dates';
import { LINK } from './link';
import { Facts, Loaded, Nothing, Section } from './Section';

const DOC_STATUS: Record<DocumentStatus, [string, BadgeTone]> = {
  VALID: ['Valid', 'success'],
  EXPIRING: ['Expiring', 'warning'],
  EXPIRED: ['Expired', 'danger'],
  MISSING: ['Missing', 'danger'],
};

function Documents({ supplierId }: { supplierId: string }) {
  const query = useDocuments();
  return (
    <Loaded query={query} what="documents">
      {(all) => {
        const mine = all.filter((d) => d.supplier_id === supplierId);
        // A required type without any record counts as missing, as in the stage approval rule.
        const absent = documentCheck(mine, supplierId).filter((r) => !mine.some((d) => d.type === r.type));
        const rows = [
          ...sortDocumentsByUrgency(mine),
          ...absent.map((r) => ({ id: r.type, type: r.type, status: r.status, expires_on: r.expires_on })),
        ];
        return (
          <>
            {mine.length === 0 && <Nothing>No document records for this supplier. The required ones are listed as missing.</Nothing>}
            <ul aria-label="Supplier documents" className="divide-y divide-border border-t border-border">
              {rows.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5">
                  <span>
                    {DOC_LABEL[d.type] ?? d.type}
                    {d.expires_on && <span className="block text-13 text-muted">Expiry date {dayLabel(d.expires_on)}</span>}
                  </span>
                  <Badge tone={DOC_STATUS[d.status][1]}>{DOC_STATUS[d.status][0]}</Badge>
                </li>
              ))}
            </ul>
          </>
        );
      }}
    </Loaded>
  );
}

export function LifecycleSection({ supplierId }: { supplierId: string }) {
  const query = useLifecycleSuppliers();
  return (
    <Section title="Lifecycle and documents" description="Where the supplier stands and which documents it holds">
      <Loaded query={query} what="the lifecycle stage">
        {(all) => {
          const row = all.find((s) => s.id === supplierId);
          return row ? (
            <Facts
              items={[
                ['Lifecycle stage', STAGE_LABEL[row.stage]],
                ['Days in this stage', row.days_in_stage],
                ['Owner', row.owner || <span className="font-normal text-muted">No owner recorded</span>],
              ]}
            />
          ) : (
            <Nothing>No lifecycle record for this supplier.</Nothing>
          );
        }}
      </Loaded>
      <Documents supplierId={supplierId} />
      <p className="border-t border-border px-5 py-3">
        <Link className={LINK} to="/lifecycle">
          Manage in Supplier Lifecycle
        </Link>
      </p>
    </Section>
  );
}

const month = (ym: string) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ym}-01T00:00:00Z`));

function Score({ supplierId }: { supplierId: string }) {
  const query = useScorecard(supplierId);
  return (
    <Loaded query={query} what="the scorecard">
      {(c) => {
        const latest = c.trend[c.trend.length - 1];
        return (
          <>
            <Facts
              items={[
                ['Grade', `${c.grade}, ${c.overall_score} out of 100`],
                [latest ? `Orders not late, ${month(latest.month)}` : 'Orders not late, latest month', `${c.on_time_pct}%`],
                ['Quality estimate', `${c.quality_acceptance_pct}%`],
                ['Cost variance', <span key="c" className="font-normal text-muted">Not measured</span>],
              ]}
            />
            <Nothing>
              The quality estimate is the supplier rating less 2 points per risk case that month, not an inspection result. A month without
              purchase orders uses the on-time figure of the supplier record; otherwise orders that are not yet due count as not late. The grade also rests on these estimates, a fixed cost value and
              approval response time, which has a default when there were no approvals.
            </Nothing>
          </>
        );
      }}
    </Loaded>
  );
}

/** The scorecard endpoint grades every supplier; the lifecycle list says whether a score applies. */
export function ScorecardSection({ supplierId }: { supplierId: string }) {
  const query = useLifecycleSuppliers();
  return (
    <Section title="Scorecard" description="Derived from purchase orders, shipments and risk cases">
      <Loaded query={query} what="the scorecard">
        {(all: LifecycleSupplier[]) => {
          const row = all.find((s) => s.id === supplierId);
          if (!row) return <Nothing>No lifecycle record for this supplier, so no score is shown.</Nothing>;
          return row.score === null ? <Nothing>Not scored at this stage.</Nothing> : <Score supplierId={supplierId} />;
        }}
      </Loaded>
    </Section>
  );
}
