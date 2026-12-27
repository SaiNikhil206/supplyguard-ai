import { Link } from 'react-router-dom';
import { useRiskCases } from '@/api/queries';
import type { Money as MoneyValue, RiskCaseListItem, SupplierDetail } from '@/api/types';
import { Money, StatusBadge } from '@/components/ui';
import { Facts, LINK, Loaded, Nothing, Section } from './Section';

/** As the backend counts it (portal CLOSED_STATES): a rejected case is still open. */
const isOpen = (c: RiskCaseListItem) => c.status !== 'RECOVERED' && c.status !== 'CLOSED';

/** One total per currency. Amounts in different currencies are never added together. */
export function sumByCurrency(cases: RiskCaseListItem[]): MoneyValue[] {
  const totals = new Map<string, number>();
  for (const c of cases) totals.set(c.exposure.currency, (totals.get(c.exposure.currency) ?? 0) + Number(c.exposure.amount));
  return [...totals].map(([currency, n]) => ({ currency, amount: n.toFixed(2) }));
}

/** The case list has no supplier filter, so the latest 100 cases are filtered here. */
function useSupplierCases(supplierId: string) {
  const query = useRiskCases({ page_size: 100 });
  const mine = query.data?.results.filter((c) => c.supplier_id === supplierId) ?? [];
  return { query, mine, partial: !!query.data?.next };
}

export function ExposureSection({ supplier }: { supplier: SupplierDetail }) {
  const { query, mine, partial } = useSupplierCases(supplier.id);
  return (
    <Section title="Open orders and exposure" description="Purchase orders still open and the money at risk in open cases">
      <Facts
        items={[
          ['Open orders', supplier.open_po_count],
          ['Value of open orders', <Money key="v" value={supplier.kpis.open_po_value} />],
        ]}
      />
      <Loaded query={query} what="exposure">
        {() => {
          const open = mine.filter(isOpen);
          const totals = sumByCurrency(open);
          return (
            <Facts
              items={[
                [
                  'Exposure in open cases',
                  totals.length === 0 ? (
                    <span className="font-normal text-muted">{partial ? 'No open case among the latest 100' : 'No open case'}</span>
                  ) : (
                    <span key="t" className="flex flex-col">
                      {totals.map((t) => (
                        <Money key={t.currency} value={t} />
                      ))}
                    </span>
                  ),
                ],
              ]}
            />
          );
        }}
      </Loaded>
      <Nothing>
        Every case except recovered or closed counts as open.{partial && ' Only the latest 100 cases are counted.'} Individual purchase order
        lines are not available on this page; each case lists the orders it affects.
      </Nothing>
    </Section>
  );
}

export function CasesSection({ supplierId }: { supplierId: string }) {
  const { query, mine, partial } = useSupplierCases(supplierId);
  return (
    <Section title="Risk cases" description={partial ? 'Taken from the latest 100 cases only' : 'Newest first'}>
      <Loaded query={query} what="risk cases">
        {() =>
          mine.length === 0 ? (
            <Nothing>No risk case {partial ? 'among the latest 100 is' : 'is'} linked to this supplier.</Nothing>
          ) : (
            <ul aria-label="Risk cases" className="divide-y divide-border border-t border-border">
              {mine.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3">
                  <div className="min-w-0">
                    <Link className={LINK} to={`/risk?case=${encodeURIComponent(c.id)}`}>
                      Open {c.id}
                    </Link>
                    <p className="break-words text-13 text-muted">{c.title}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={c.status} />
                    <span className="text-13 text-muted">
                      <Money value={c.exposure} />, {c.affected_po_count} {c.affected_po_count === 1 ? 'order' : 'orders'} affected
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </Section>
  );
}
