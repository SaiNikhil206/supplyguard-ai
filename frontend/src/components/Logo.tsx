import { cn } from '@/lib/utils';

export const BRAND_NAME = 'SupplyGuard AI by EasyStepIn';

/**
 * EasyStepIn emblem (ring of figures with "esi"). Sits on a white chip so the dark figure and colours
 * stay legible on dark surfaces. Decorative by default: the text next to it carries the name.
 */
export function LogoMark({ className, alt = '' }: { className?: string; alt?: string }) {
  return (
    <span className={cn('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white p-1 shadow-soft ring-1 ring-border', className)}>
      <img src="/brand/easystepin-emblem.png" alt={alt} width={256} height={256} className="h-full w-full object-contain" />
    </span>
  );
}

/** Full EasyStepIn logo (emblem + wordmark) on a white chip. Meaningful alt text. */
export function EasyStepInLogo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex rounded-lg bg-white px-3 py-2', className)}>
      <img src="/brand/easystepin-logo.png" alt="EasyStepIn logo" width={600} height={252} className="h-10 w-auto" />
    </span>
  );
}

/** Product name; "by EasyStepIn" line sits under it in the sidebar. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-base font-semibold leading-tight tracking-[-0.01em] text-foreground', className)}>
      SupplyGuard
      <span className="ml-1 text-primary">AI</span>
    </span>
  );
}
