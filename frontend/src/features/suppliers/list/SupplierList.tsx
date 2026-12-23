import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { Supplier } from '@/api/types';
import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';
import { RiskLevelScore, SupplierFacts } from './parts';
import { byRisk } from './sort';

const ROW = 'relative flex items-start gap-3 px-5 py-3';

/** Phones: name and on-time rate, then the facts, then the risk; inside the table card. */
export function SupplierList({ suppliers, loading }: { suppliers?: Supplier[]; loading?: boolean }) {
  return (
    <ul aria-label="Suppliers" aria-busy={loading || undefined} className="divide-y divide-border">
      {loading
        ? Array.from({ length: 10 }, (_, i) => (
            <li key={i} data-testid="skeleton-row" className={ROW}>
              <div className="flex-1 space-y-2 py-1">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-6 w-4/5" />
              </div>
            </li>
          ))
        : byRisk(suppliers ?? []).map((s) => (
            <li key={s.id} className={`group ${ROW} transition-colors hover:bg-surface-2/60`}>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/suppliers/${s.id}`}
                    className="block min-w-0 font-medium leading-6 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                  >
                    <span title={s.name} className="line-clamp-2 break-words">
                      {s.name}
                    </span>
                  </Link>
                  <span
                    className={cn(
                      'shrink-0 text-13 leading-6 tabular-nums text-muted',
                      s.on_time_delivery_pct < 75 && 'font-medium text-danger',
                    )}
                  >{`${s.on_time_delivery_pct}% on time`}</span>
                </div>
                <p className="text-13 text-muted">
                  <SupplierFacts supplier={s} />
                  {s.single_source && (
                    <>
                      {', '}
                      <span>Single source</span>
                    </>
                  )}
                  {s.risk_rising && (
                    <>
                      {', '}
                      <span>Risk rising</span>
                    </>
                  )}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-13 text-muted">
                  <RiskLevelScore supplier={s} />
                  <span>{`${s.open_po_count} open ${s.open_po_count === 1 ? 'PO' : 'POs'}`}</span>
                </div>
              </div>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 self-center text-muted" />
            </li>
          ))}
    </ul>
  );
}
