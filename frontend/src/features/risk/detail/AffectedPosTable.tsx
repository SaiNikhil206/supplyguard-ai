import type { AffectedPO } from '@/api/types';
import { Card, CardHeader, CardTitle, Money, Table, TBody, TD, TH, THead, TR, TableEmptyRow } from '@/components/ui';
import { formatDate } from './format';

/** Quantity and stock cover get their own column only where there is room, else they sit under the order. */
const WIDE = 'hidden md:table-cell lg:hidden xl:table-cell';
const NARROW = 'block md:hidden lg:block xl:hidden';

const late = (days: number) => (days > 0 ? `${days} day${days === 1 ? '' : 's'} late` : 'On time');
const cover = (days: number | null) => (days == null ? 'Unknown' : `${days} day${days === 1 ? '' : 's'}`);

export function AffectedPosTable({ pos, flags = [] }: { pos: AffectedPO[]; flags?: string[] }) {
  const currency = pos[0]?.value.currency ?? 'INR';
  const total = pos.reduce((a, p) => a + Number(p.value.amount), 0);
  return (
    <Card className="overflow-hidden" role="region" aria-labelledby="pos-heading">
      <CardHeader>
        <CardTitle id="pos-heading">Affected purchase orders ({pos.length})</CardTitle>
        {pos.length > 0 && (
          <span className="text-sm font-semibold">
            <Money amount={total.toFixed(2)} currency={currency} />
          </span>
        )}
      </CardHeader>
      {/* Not capped in height: the total in the footer must stay in view. */}
      <Table aria-labelledby="pos-heading" stickyHeader={false}>
        <THead>
          <tr>
            <TH>Order</TH>
            <TH>Due date</TH>
            <TH className={`text-right ${WIDE}`}>Quantity</TH>
            <TH className={`text-right ${WIDE}`}>Stock cover</TH>
            <TH className="text-right">Value</TH>
          </tr>
        </THead>
        <TBody>
          {pos.length === 0 ? (
            <TableEmptyRow colSpan={5}>No affected purchase orders</TableEmptyRow>
          ) : (
            pos.map((p) => (
              <TR key={`${p.po_id}-${p.item_id}`}>
                <TD>
                  <span className="font-mono text-xs">{p.po_id}</span>
                  <span className="block">{p.item_name}</span>
                  <span className="block font-mono text-xs text-muted">{p.item_id}</span>
                  <span className={`text-13 text-muted ${NARROW}`}>
                    Quantity {p.qty}, stock cover {cover(p.stock_cover_days).toLowerCase()}
                  </span>
                </TD>
                <TD>
                  {formatDate(p.due_date)}
                  <span className="block text-13 text-muted">{late(p.days_late_estimate)}</span>
                </TD>
                <TD className={`num text-right ${WIDE}`}>{p.qty}</TD>
                <TD className={`num text-right ${WIDE}`}>{cover(p.stock_cover_days)}</TD>
                <TD className="text-right">
                  <Money value={p.value} />
                </TD>
              </TR>
            ))
          )}
        </TBody>
        {pos.length > 0 && (
          <tfoot>
            <tr className="border-t border-border-strong font-semibold">
              <th scope="row" colSpan={2} className="py-2 pl-5 pr-3 text-left text-sm">
                Total exposure
              </th>
              <td className={WIDE} />
              <td className={WIDE} />
              <td className="py-2 pl-3 pr-5 text-right text-sm" data-testid="total-exposure">
                <Money amount={total.toFixed(2)} currency={currency} />
              </td>
            </tr>
          </tfoot>
        )}
      </Table>
      {flags.length > 0 && (
        <div role="note" aria-label="Data quality flags" className="border-t border-border px-5 py-3 text-13">
          <p className="font-medium">Data quality flags</p>
          <ul className="list-disc pl-5 text-muted">
            {flags.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
