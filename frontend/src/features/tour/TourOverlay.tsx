import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type RefObject } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Button } from '@/components/ui';
import type { TourStep } from './steps';

interface Props {
  step: TourStep;
  index: number;
  total: number;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
  returnFocusTo: RefObject<HTMLElement | null>;
}

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;
const MIN_TARGET = 24;
const POPOVER_W = 360;
const GAP = 12;
const FIND_TIMEOUT_MS = 2500;

const reducedMotion = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function measure(el: Element): Box {
  const r = el.getBoundingClientRect();
  // WCAG 2.5.8: never highlight a target smaller than 24 x 24.
  const width = Math.max(r.width, MIN_TARGET);
  const height = Math.max(r.height, MIN_TARGET);
  return { top: r.top - (height - r.height) / 2, left: r.left - (width - r.width) / 2, width, height };
}

/** Spotlight cut-out plus an anchored (or centred) step card, trapped in a Radix Dialog. */
export function TourOverlay({ step, index, total, onBack, onNext, onSkip, onFinish, returnFocusTo }: Props) {
  // `found` belongs to one step; a different step means "still looking".
  const [found, setFound] = useState<{ step: TourStep; box: Box | null } | null>(null);
  const current = found && found.step === step ? found : null;
  const box = current?.box ?? null;
  const resolved = current !== null;
  const cardRef = useRef<HTMLDivElement>(null);
  const [cardH, setCardH] = useState(220);
  const last = index === total - 1;
  const first = index === 0;

  // Find the target (it may mount after navigation or data load); fall back to a centred card.
  useEffect(() => {
    let timer = 0;
    let done = false;
    const started = performance.now();
    const attempt = () => {
      if (done) return;
      const el = step.target ? document.querySelector(step.target) : null;
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
        setFound({ step, box: measure(el) });
        return;
      }
      if (!step.target || performance.now() - started > FIND_TIMEOUT_MS) {
        setFound({ step, box: null });
        return;
      }
      timer = window.setTimeout(attempt, 100);
    };
    timer = window.setTimeout(attempt, 0);
    return () => {
      done = true;
      window.clearTimeout(timer);
    };
  }, [step]);

  // Keep the spotlight on the target while scrolling / resizing.
  const hasBox = box !== null;
  useEffect(() => {
    if (!hasBox || !step.target) return;
    const update = () => {
      const el = document.querySelector(step.target as string);
      if (el) setFound({ step, box: measure(el) });
    };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [step, hasBox]);

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight);
  }, [step, resolved]);

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(POPOVER_W, vw - 16);
  let style: CSSProperties;
  if (box) {
    const below = box.top + box.height + PAD + GAP;
    const above = box.top - PAD - GAP - cardH;
    // Prefer below, then above; otherwise dock to the bottom edge.
    const top = below + cardH <= vh - 8 ? below : above >= 8 ? above : Math.max(8, vh - cardH - 16);
    const left = Math.min(Math.max(8, box.left + box.width / 2 - w / 2), vw - w - 8);
    style = { top, left, width: w };
  } else {
    style = { top: Math.max(8, (vh - cardH) / 2), left: Math.max(8, (vw - w) / 2), width: w };
  }

  const advance = () => (last ? onFinish() : onNext());
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      advance();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (!first) onBack();
    } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      advance();
    }
  };

  const label = `Step ${index + 1} of ${total}`;

  return (
    <>
      {box && (
        <div
          aria-hidden="true"
          data-testid="tour-spotlight"
          className="pointer-events-none fixed z-[49] rounded-lg ring-2 ring-primary shadow-[0_0_0_9999px_rgba(15,23,42,0.55)] transition-all duration-200 motion-reduce:transition-none"
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      )}
      {!box && resolved && <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[49] bg-slate-900/55" />}
      <DialogPrimitive.Root open onOpenChange={(open) => !open && onSkip()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Content
            ref={cardRef}
            data-tour-popover=""
            data-centered={box ? 'false' : 'true'}
            style={style}
            onKeyDown={onKeyDown}
            onCloseAutoFocus={(e) => {
              const t = returnFocusTo.current;
              if (t && document.contains(t)) {
                e.preventDefault();
                t.focus();
              }
            }}
            className="fixed z-50 grid gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lift transition-[top,left] duration-200 focus-visible:outline-none motion-reduce:transition-none"
          >
            <p className="text-xs font-semibold tracking-wide text-primary">{label}</p>
            <DialogPrimitive.Title className="text-base font-semibold leading-tight">{step.title}</DialogPrimitive.Title>
            <DialogPrimitive.Description className="text-sm text-muted">
              {step.body}
              {step.hint && <span className="mt-1 block font-medium text-foreground">Try it: {step.hint}</span>}
            </DialogPrimitive.Description>
            <p role="status" aria-live="polite" className="sr-only">
              {label}: {step.title}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={onSkip}>
                Skip
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={onBack} disabled={first}>
                  Back
                </Button>
                {last ? (
                  <Button size="sm" onClick={onFinish} autoFocus>
                    Finish
                  </Button>
                ) : (
                  <Button size="sm" onClick={onNext} autoFocus>
                    Next
                  </Button>
                )}
              </div>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
