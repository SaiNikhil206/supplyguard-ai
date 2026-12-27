import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { requestActionLabel, STAGE_LABEL } from './logic';
import { STAGES, type LifecycleStage, type LifecycleSupplier } from './types';
import { countryName, daysInStage } from './words';

/** Cards shown in a column before "Show all". */
const PREVIEW = 8;

/** Which side of a sideways scroller still hides columns. */
function useScrollEdge() {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState<'left' | 'right' | 'both'>();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdge(left && right ? 'both' : left ? 'left' : right ? 'right' : undefined);
    };
    check();
    el.addEventListener('scroll', check, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check);
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', check);
      ro?.disconnect();
    };
  }, []);
  return { ref, edge };
}

export interface PipelineBoardProps {
  columns: Record<LifecycleStage, LifecycleSupplier[]>;
  pendingIds: Set<string>;
  canRequest: boolean;
  onRequest: (s: LifecycleSupplier) => (e: MouseEvent<HTMLButtonElement>) => void;
}

/** Seven stage columns: side by side from 1440 px, below that scrolled inside the card. */
export function PipelineBoard({ columns, pendingIds, canRequest, onRequest }: PipelineBoardProps) {
  const { ref, edge } = useScrollEdge();
  const [all, setAll] = useState<Partial<Record<LifecycleStage, boolean>>>({});

  return (
    <div
      ref={ref}
      role="region"
      aria-label="Pipeline board"
      tabIndex={0}
      data-scroll={edge}
      className={cn(
        'overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        'data-[scroll=right]:shadow-[inset_-14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
        'data-[scroll=left]:shadow-[inset_14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
        'data-[scroll=both]:shadow-[inset_14px_0_10px_-12px_hsl(var(--shadow)/0.3),inset_-14px_0_10px_-12px_hsl(var(--shadow)/0.3)]',
      )}
    >
      <div className="flex items-start gap-3 px-5 py-4 min-[1440px]:grid min-[1440px]:grid-cols-7 min-[1440px]:gap-2">
        {STAGES.map((stage) => {
          const list = columns[stage];
          const shown = all[stage] ? list : list.slice(0, PREVIEW);
          return (
            <section key={stage} aria-label={`${STAGE_LABEL[stage]} stage`} className="w-52 shrink-0 min-[1440px]:w-auto min-[1440px]:min-w-0">
              <header className="mb-2 flex items-baseline justify-between gap-2 border-b border-border pb-2">
                <h3 className="text-sm font-semibold text-foreground">{STAGE_LABEL[stage]}</h3>
                <span className="text-13 tabular-nums text-muted" data-testid={`count-${stage}`}>
                  {list.length}
                </span>
              </header>
              <ul className="space-y-2">
                {shown.map((s) => (
                  <li key={s.id} id={`sup-card-${s.id}`} tabIndex={-1} className="break-words rounded-md border border-border bg-card p-2.5 shadow-soft">
                    <p className="text-sm font-medium text-foreground">{s.name}</p>
                    <p className="text-13 text-muted">
                      {s.category}, {countryName(s.country)}
                    </p>
                    <p className="text-13 text-muted">{daysInStage(s.days_in_stage)}</p>
                    <p className="text-13 text-muted">Owner {s.owner}</p>
                    {pendingIds.has(s.id) ? (
                      <Badge tone="warning" size="sm" className="mt-2">
                        Pending approval
                      </Badge>
                    ) : (
                      canRequest &&
                      requestActionLabel(s.stage) && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="mt-2 h-auto min-h-8 w-full whitespace-normal px-2 py-1 leading-tight"
                          onClick={onRequest(s)}
                          aria-label={`${requestActionLabel(s.stage)}: ${s.name}`}
                        >
                          {requestActionLabel(s.stage)}
                        </Button>
                      )
                    )}
                  </li>
                ))}
                {list.length === 0 && <li className="py-2 text-13 text-muted">No suppliers</li>}
              </ul>
              {list.length > PREVIEW && (
                <Button size="sm" variant="ghost" className="mt-2 w-full" aria-expanded={!!all[stage]} onClick={() => setAll((a) => ({ ...a, [stage]: !a[stage] }))}>
                  {all[stage] ? 'Show fewer' : `Show all ${list.length}`}
                </Button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
