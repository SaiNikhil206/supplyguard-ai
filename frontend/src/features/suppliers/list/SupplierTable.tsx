import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Supplier } from '@/api/types';
import { Skeleton, TBody, TD, TH, THead, TR, Table } from '@/components/ui';
import { cn } from '@/lib/utils';
import { RiskLevelScore, SupplierFacts, SupplierMonogram } from './parts';
import { countryName } from './risk';
import { byRisk } from './sort';

// Fixed narrow columns on small desktops and tablets; from xl shares, so a large screen spreads the space.
const COLUMNS = [
  { label: 'Supplier', className: '' },
  { label: 'Country', className: 'hidden w-[12%] xl:table-cell' },
  { label: 'Risk', className: 'w-44 lg:w-52 xl:w-[21%]' },
  { label: 'Open POs', className: 'w-24 xl:w-[9%]', numeric: true },
  { label: 'On-time %', className: 'w-24 xl:w-[10%]', numeric: true },
];
const COUNTRY = 'hidden xl:table-cell';

export function SupplierTable({ suppliers, loading }: { suppliers?: Supplier[]; loading?: boolean }) {
  return (
    <Table aria-label="Suppliers" aria-busy={loading || undefined} className="table-fixed">
      <THead>
        <tr>
          {COLUMNS.map((c) => (
            <TH key={c.label} numeric={c.numeric} className={c.className}>
              {c.label}
            </TH>
          ))}
          <TH className="w-10 lg:w-12">
            <span className="sr-only">Actions</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {loading
          ? Array.from({ length: 10 }, (_, r) => (
              <TR key={r} data-testid="skeleton-row" className="h-14">
                <TD className="py-1.5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="hidden h-9 w-9 shrink-0 rounded-md lg:block" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-40 max-w-full" />
                      <Skeleton className="h-3 w-24 max-w-full" />
                    </div>
                  </div>
                </TD>
                <TD className={COUNTRY}>
                  <Skeleton className="h-4 w-20 max-w-full" />
                </TD>
                <TD>
                  <Skeleton className="h-6 w-24 max-w-full rounded-full" />
                </TD>
                <TD>
                  <Skeleton className="ml-auto h-4 w-8" />
                </TD>
                <TD>
                  <Skeleton className="ml-auto h-4 w-10" />
                </TD>
                <TD />
              </TR>
            ))
          : byRisk(suppliers ?? []).map((s) => (
              <TR key={s.id} className="group relative h-14">
                <TD className="py-1.5">
                  <div className="flex items-center gap-3">
                    <SupplierMonogram name={s.name} level={s.risk_level} className="hidden lg:flex" />
                    <div className="min-w-0">
                      {/* The link covers the whole row. */}
                      <Link
                        to={`/suppliers/${s.id}`}
                        className="block font-medium leading-6 text-foreground after:absolute after:inset-0 group-hover:text-primary focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                      >
                        <span title={s.name} className="line-clamp-2 break-words">
                          {s.name}
                        </span>
                      </Link>
                      {/* Wraps on tablets, where cutting it off would hide the country. */}
                      <span className="block text-13 text-muted lg:truncate">
                        <SupplierFacts supplier={s} countryClassName="xl:hidden" />
                      </span>
                    </div>
                  </div>
                </TD>
                <TD truncate className={COUNTRY}>
                  {countryName(s.country)}
                </TD>
                <TD className="py-1.5">
                  <RiskLevelScore supplier={s} chipClassName="w-[5.5rem]" barClassName="hidden lg:block" />
                  {(s.single_source || s.risk_rising) && (
                    <span className="mt-0.5 block text-13 text-muted">
                      {s.single_source && <span>Single source</span>}
                      {s.single_source && s.risk_rising && ', '}
                      {s.risk_rising && <span>Risk rising</span>}
                    </span>
                  )}
                </TD>
                <TD numeric>{s.open_po_count}</TD>
                <TD numeric className={cn(s.on_time_delivery_pct < 75 && 'font-medium text-danger')}>
                  {s.on_time_delivery_pct}%
                </TD>
                <TD className="text-right">
                  <ChevronRight
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary"
                  />
                </TD>
              </TR>
            ))}
      </TBody>
    </Table>
  );
}
