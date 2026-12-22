import { forwardRef, useCallback, type ComponentPropsWithoutRef, type ElementRef, type ReactNode } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { useSlidingIndicator } from '@/lib/useSlidingIndicator';
import { cn } from '@/lib/utils';

export const Tabs = TabsPrimitive.Root;

/** Underline tabs: the 2px indicator slides to the active tab; the row scrolls sideways when it must. */
export const TabsList = forwardRef<ElementRef<typeof TabsPrimitive.List>, ComponentPropsWithoutRef<typeof TabsPrimitive.List>>(
  function TabsList({ className, ...props }, ref) {
    const indicator = useSlidingIndicator<HTMLDivElement>();
    const setRef = useCallback(
      (node: HTMLDivElement | null) => {
        indicator(node);
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
      },
      [indicator, ref],
    );
    return (
      <TabsPrimitive.List
        ref={setRef}
        className={cn(
          'group/tabs relative flex w-full max-w-full items-stretch gap-6 overflow-x-auto text-muted shadow-[inset_0_-1px_0_hsl(var(--border))]',
          'data-[indicator]:before:absolute data-[indicator]:before:bottom-0 data-[indicator]:before:left-0 data-[indicator]:before:h-0.5',
          'data-[indicator]:before:w-[var(--indicator-w)] data-[indicator]:before:translate-x-[var(--indicator-x)] data-[indicator]:before:rounded-full data-[indicator]:before:bg-primary',
          'data-[indicator=animate]:before:transition-all data-[indicator=animate]:before:duration-slow',
          className,
        )}
        {...props}
      />
    );
  },
);

export interface TabsTriggerProps extends ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  /** Number of items behind the tab, shown as a pill. */
  count?: ReactNode;
}

export const TabsTrigger = forwardRef<ElementRef<typeof TabsPrimitive.Trigger>, TabsTriggerProps>(function TabsTrigger(
  { className, count, children, ...props },
  ref,
) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'group/tab relative inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-medium transition-colors coarse:h-11',
        'hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
        'disabled:pointer-events-none disabled:opacity-50 data-[state=active]:font-semibold data-[state=active]:text-foreground',
        // Own underline until the sliding one has measured.
        'data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:bg-primary',
        'group-data-[indicator]/tabs:after:hidden',
        className,
      )}
      {...props}
    >
      {children}
      {count != null && ' '}
      {count != null && (
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-3 px-1.5 text-xs font-semibold text-muted group-data-[state=active]/tab:bg-accent group-data-[state=active]/tab:text-accent-foreground">
          {count}
        </span>
      )}
    </TabsPrimitive.Trigger>
  );
});

export const TabsContent = forwardRef<
  ElementRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(function TabsContent({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={cn('mt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background', className)}
      {...props}
    />
  );
});
