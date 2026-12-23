import { ChevronRight } from 'lucide-react';
import type { RiskCaseListItem } from '@/api/types';
import { RowLink } from '@/components/patterns/ListCard';
import { StageRail } from '@/components/patterns/StageRail';
import { Money, SeverityBadge, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { caseName, eventTypeLabel } from '@/lib/caseText';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import { relativeTime } from './format';
import { NewMark } from './NewMark';

interface Props {
  items: RiskCaseListItem[];
  fresh: Set<string>;
  now: number;
}

export function CaseTable({ items, fresh, now }: Props) {
  // From 1280 px the supplier has its own column, below that it is part of the muted line.
  const wide = useMediaQuery('(min-width: 1280px)');
  // On a tablet the title needs the room: POs and age move under the exposure.
  const tablet = useMediaQuery('(max-width: 1023px)');
  return (
    <Table aria-label="Risk cases">
      <THead>
        <tr>
          <TH>Case</TH>
          {wide && <TH>Supplier</TH>}
          <TH>Severity</TH>
          <TH>Status</TH>
          {!tablet && <TH numeric>POs</TH>}
          <TH numeric>Exposure</TH>
          {!tablet && (
            <>
              <TH>Created</TH>
            </>
          )}
          <TH aria-hidden="true" />
        </tr>
      </THead>
      <TBody>
        {items.map((c) => {
          const isNew = fresh.has(c.id);
          const name = caseName(c);
          const supplier = c.supplier_name ?? c.supplier_id;
          const nameId = `case-name-${c.id}`;
          // The muted line names the supplier only where neither a column nor the title does.
          const showSupplier = !wide && !name.includes(supplier);
          const age = (
            <time dateTime={c.created_at} title={new Date(c.created_at).toLocaleString()}>
              {relativeTime(c.created_at, now)}
            </time>
          );
          return (
            <TR
              key={c.id}
              className={cn(
                'group relative h-14',
                isNew && 'animate-in fade-in-0 duration-300 bg-accent ring-2 ring-inset ring-primary hover:bg-accent',
              )}
            >
              <TD className={cn('max-w-0 py-2', wide ? 'w-[40%] 2xl:w-[34%]' : 'w-[48%]')}>
                <span className="flex items-center gap-2">
                  <span id={nameId} title={name} className="line-clamp-2 min-w-0 break-words font-medium">
                    {name}
                  </span>
                  {isNew && <NewMark />}
                </span>
                <span
                  title={[c.id, eventTypeLabel(c.event_type), ...(showSupplier ? [supplier] : [])].join(', ')}
                  className="block truncate text-13 text-muted"
                >
                  <RowLink to={`/risk/${c.id}`} aria-describedby={nameId} className="num font-medium text-primary hover:underline">
                    {c.id}
                  </RowLink>
                  {', '}
                  <span>{eventTypeLabel(c.event_type)}</span>
                  {showSupplier && (
                    <>
                      {', '}
                      <span>{supplier}</span>
                    </>
                  )}
                </span>
              </TD>
              {wide && (
                <TD className="w-[20%] max-w-0 py-1.5 2xl:w-[22%]">
                  <span title={supplier} className="line-clamp-2">
                    {supplier}
                  </span>
                </TD>
              )}
              <TD className="whitespace-nowrap py-2">
                <SeverityBadge severity={c.severity} />
              </TD>
              <TD className="whitespace-nowrap py-2">
                <StageRail status={c.status} />
              </TD>
              {!tablet && <TD numeric className="py-2">{c.affected_po_count}</TD>}
              <TD numeric className="whitespace-nowrap py-2 font-medium">
                <Money value={c.exposure} />
                {tablet && (
                  <span className="block text-13 font-normal text-muted">
                    {c.affected_po_count} {c.affected_po_count === 1 ? 'PO' : 'POs'}, {age}
                  </span>
                )}
              </TD>
              {!tablet && <TD className="whitespace-nowrap py-2 text-muted">{age}</TD>}
              <TD className="w-px py-2">
                <ChevronRight
                  aria-hidden="true"
                  className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
