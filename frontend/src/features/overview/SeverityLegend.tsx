import type { Severity } from '@/api/types';
import { cn } from '@/lib/utils';
import type { CountDatum } from '@/lib/overviewStats';
import { SEVERITY_FILL } from './charts/palette';

/** Rows of swatch, name, count and share. Hidden from screen readers: the card has a text summary. */
export function SeverityLegend({ data, className }: { data: CountDatum<Severity>[]; className?: string }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  return (
    <ul aria-hidden="true" className={cn('w-full min-w-0 divide-y divide-border/70 text-sm', className)}>
      {data.map((d) => (
        <li key={d.key} className="flex items-center gap-2.5 py-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: SEVERITY_FILL[d.key] }} />
          <span className={cn(!d.value && 'text-muted')}>{d.label}</span>
          <span className={cn('ml-auto font-semibold tabular-nums', !d.value && 'text-muted')}>{d.value}</span>
          <span className="w-10 text-right text-13 tabular-nums text-muted">{total > 0 ? Math.round((d.value / total) * 100) : 0}%</span>
        </li>
      ))}
    </ul>
  );
}
