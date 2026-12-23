import type { RiskLevel, Supplier } from '@/api/types';
import { SeverityBadge } from '@/components/ui';
import { cn } from '@/lib/utils';
import { SUPPLIER_STATUS } from '../status';
import { LEVEL_BAR, countryName, initials } from './risk';

/** Neutral monogram avatar; decorative (name is always rendered beside it). */
export function SupplierMonogram({ name, level, className }: { name: string; level?: RiskLevel; className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-level={level}
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-surface-2 text-xs font-semibold text-muted ring-1 ring-inset ring-border',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

/** Level chip, then the score with a thin bar. Without a score only the chip: nothing is made up. */
export function RiskLevelScore({
  supplier,
  chipClassName,
  barClassName,
}: {
  supplier: Supplier;
  /** A fixed slot for the chip lines the scores up in a column. */
  chipClassName?: string;
  barClassName?: string;
}) {
  const { risk_level: level, risk_score: score } = supplier;
  return (
    <span className="flex items-center gap-2">
      <span className={cn('shrink-0', chipClassName)}>
        <SeverityBadge severity={level} />
      </span>
      {score != null && (
        <>
          <span className="w-6 text-right text-13 font-medium tabular-nums">{score}</span>
          <span aria-hidden="true" className={cn('h-1.5 w-12 overflow-hidden rounded-full bg-surface-3', barClassName)}>
            <span
              className={cn('block h-full rounded-full', LEVEL_BAR[level])}
              style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
            />
          </span>
        </>
      )}
    </span>
  );
}

/** Status (only when not Active, first so it is never cut off), number, category and, where there is no column for it, country. */
export function SupplierFacts({ supplier: s, countryClassName }: { supplier: Supplier; countryClassName?: string }) {
  return (
    <>
      {s.status !== 'ACTIVE' && (
        <>
          <span className="font-medium text-foreground">{SUPPLIER_STATUS[s.status]?.label ?? s.status}</span>
          {', '}
        </>
      )}
      {`${s.id}, ${s.category}`}
      <span className={countryClassName}>{`, ${countryName(s.country)}`}</span>
    </>
  );
}
