import type { KeyboardEvent, ReactNode } from 'react';
import { useSlidingIndicator } from '@/lib/useSlidingIndicator';
import { cn } from '@/lib/utils';

export interface SegmentedItem<T extends string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
}

export interface SegmentedProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  items: SegmentedItem<T>[];
  'aria-label': string;
  className?: string;
}

/** View or range switch inside a card: a group of toggle buttons with a sliding white pill. */
export function Segmented<T extends string>({ value, onValueChange, items, className, ...rest }: SegmentedProps<T>) {
  const indicator = useSlidingIndicator<HTMLDivElement>();

  // Arrows move focus only; Enter or Space selects. Every button stays in the Tab order.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const buttons = Array.from(e.currentTarget.querySelectorAll('button'));
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    e.preventDefault();
    buttons[(at + step + buttons.length) % buttons.length].focus();
  };

  return (
    <div
      ref={indicator}
      role="group"
      aria-label={rest['aria-label']}
      onKeyDown={onKeyDown}
      className={cn(
        'group/seg relative inline-flex h-9 max-w-full items-center gap-0.5 overflow-x-auto rounded-md bg-surface-3/70 p-[3px] text-13 font-medium coarse:h-11',
        'data-[indicator]:before:absolute data-[indicator]:before:left-0 data-[indicator]:before:top-0 data-[indicator]:before:h-[var(--indicator-h)] data-[indicator]:before:w-[var(--indicator-w)]',
        'data-[indicator]:before:translate-x-[var(--indicator-x)] data-[indicator]:before:translate-y-[var(--indicator-y)] data-[indicator]:before:rounded-sm data-[indicator]:before:bg-card data-[indicator]:before:shadow-raised data-[indicator]:before:ring-1 data-[indicator]:before:ring-border',
        'data-[indicator=animate]:before:transition-all data-[indicator=animate]:before:duration-slow',
        className,
      )}
    >
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === value}
          onClick={() => onValueChange(item.value)}
          className={cn(
            'relative inline-flex h-full shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm px-3 text-muted transition-colors hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:text-foreground [&_svg]:h-4 [&_svg]:w-4',
            // Own pill until the sliding one has measured.
            item.value === value && 'bg-card shadow-raised group-data-[indicator]/seg:bg-transparent group-data-[indicator]/seg:shadow-none',
          )}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}
