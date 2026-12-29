import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { listAudit, type AuditEvent } from '@/api/admin/audit';
import { useAuth } from '@/auth/AuthProvider';
import { ROUTE_ROLES } from '@/auth/routeRoles';
import { dayTimeLabel } from './dates';
import { LINK } from './link';
import { Loaded, Nothing, Section } from './Section';

const ENTITY_TYPES = ['Supplier', 'StageRequest', 'Offboarding'];
/** Pages of 25 events read per record type. */
const MAX_PAGES = 4;

/** The audit API filters by record type only, so events of this supplier are picked out here. */
async function supplierEvents(supplierId: string): Promise<{ events: AuditEvent[]; truncated: boolean }> {
  let truncated = false;
  const perType = await Promise.all(
    ENTITY_TYPES.map(async (entity_type) => {
      const found: AuditEvent[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const res = await listAudit({ entity_type, page });
        found.push(
          ...res.results.filter((e) => (e.entity_type === 'Supplier' && e.entity_id === supplierId) || e.data.supplier_id === supplierId),
        );
        if (!res.next) return found;
      }
      truncated = true;
      return found;
    }),
  );
  return { events: perType.flat().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)), truncated };
}

/** "lifecycle.stage.requested" -> "Lifecycle stage requested". */
const actionWords = (action: string) => {
  const words = action.replace(/[._]/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

function Trail({ supplierId }: { supplierId: string }) {
  const query = useQuery({ queryKey: ['audit', 'supplier', supplierId], queryFn: () => supplierEvents(supplierId) });
  return (
    <>
      <Loaded query={query} what="the audit trail">
        {({ events, truncated }) => (
          <>
            {events.length === 0 ? (
              <Nothing>
                {truncated ? 'None found in the latest 100 events of each record type.' : 'No supplier, stage request or offboarding events recorded.'}
              </Nothing>
            ) : (
              <ul aria-label="Audit trail" className="divide-y divide-border border-t border-border">
                {events.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-2.5">
                    <span className="font-medium">{actionWords(e.action)}</span>
                    <span className="text-13 text-muted">
                      {e.actor.name}, <time dateTime={e.at}>{dayTimeLabel(e.at)}</time>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {truncated && events.length > 0 && <Nothing>Older events may exist: only the latest 100 events of each record type were searched.</Nothing>}
          </>
        )}
      </Loaded>
      <p className="border-t border-border px-5 py-3">
        <Link className={LINK} to="/audit">
          Open Audit Center
        </Link>
      </p>
    </>
  );
}

export function AuditSection({ supplierId }: { supplierId: string }) {
  const { me } = useAuth();
  const allowed = !!me && (ROUTE_ROLES.audit as readonly string[]).includes(me.role);
  return (
    <Section title="Audit trail" description="Events on this supplier, its stage requests and offboarding. Case events are in each case.">
      {allowed ? <Trail supplierId={supplierId} /> : <Nothing>Your role cannot view the audit trail.</Nothing>}
    </Section>
  );
}
