import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { RefObject } from 'react';
import { Button } from '@/components/ui';

/** First card: browsers block speech until a click, so narration starts from this button. */
export function TourIntro({
  onStart,
  onSkip,
  returnFocusTo,
}: {
  onStart: () => void;
  onSkip: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}) {
  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[49] bg-[hsl(218_45%_12%/0.55)]" />
      <DialogPrimitive.Root open onOpenChange={(o) => !o && onSkip()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Content
            data-tour-popover=""
            data-testid="tour-intro"
            onCloseAutoFocus={(e) => {
              const t = returnFocusTo.current;
              if (t && document.contains(t)) {
                e.preventDefault();
                t.focus();
              }
            }}
            className="fixed left-1/2 top-1/2 z-50 grid w-[min(24rem,calc(100vw-1rem))] -translate-x-1/2 -translate-y-1/2 gap-3 rounded-xl border border-border bg-popover p-5 text-popover-foreground shadow-lift focus-visible:outline-none"
          >
            <DialogPrimitive.Title className="text-lg font-semibold">Welcome to SupplyGuard AI</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted">
              A short guided tour of the key features. Your guide reads each step aloud, and every step is also shown as text.
            </DialogPrimitive.Description>
            <div className="flex justify-between gap-2 pt-1">
              <Button variant="ghost" onClick={onSkip}>
                Skip
              </Button>
              <Button onClick={onStart} autoFocus>
                Start guided tour
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
