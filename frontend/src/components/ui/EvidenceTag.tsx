import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Calculator, CircleCheck, CircleHelp, CircleSlash, type LucideIcon } from 'lucide-react';
import type { BadgeSize } from './Badge';

export type EvidenceKind = 'FACT' | 'ESTIMATE' | 'ASSUMPTION' | 'MISSING_DATA';

// Each kind differs in text label, glyph AND border style - never colour alone.
const META: Record<EvidenceKind, { label: string; glyph: string; cls: string; hint: string }> = {
  FACT: {
    label: 'Fact',
    glyph: '✓',
    cls: 'border border-solid border-success-line bg-success-soft text-success',
    hint: 'Verified from source data',
  },
  ESTIMATE: {
    label: 'Estimate',
    glyph: '≈',
    cls: 'border border-dashed border-info-fill/60 bg-info-soft text-info',
    hint: 'Calculated or predicted',
  },
  ASSUMPTION: {
    label: 'Assumption',
    glyph: '?',
    cls: 'border border-dotted border-warning-fill bg-warning-soft text-warning',
    hint: 'Assumed, not verified',
  },
  MISSING_DATA: {
    label: 'Missing data',
    glyph: '∅',
    cls: 'border-[3px] border-double border-danger-fill/60 bg-transparent text-danger',
    hint: 'Data not available',
  },
};
const sizes: Record<BadgeSize, string> = {
  sm: 'min-h-5 gap-1 px-2 text-xs',
  md: 'min-h-6 gap-1.5 px-2.5 text-xs',
};

const ICONS: Record<EvidenceKind, { icon: LucideIcon; tone: string }> = {
  FACT: { icon: CircleCheck, tone: 'text-success' },
  ESTIMATE: { icon: Calculator, tone: 'text-info' },
  ASSUMPTION: { icon: CircleHelp, tone: 'text-warning' },
  MISSING_DATA: { icon: CircleSlash, tone: 'text-danger' },
};

export interface EvidenceTagProps extends HTMLAttributes<HTMLSpanElement> {
  kind: EvidenceKind;
  size?: BadgeSize;
  /** Icon plus screen-reader label, for lists whose heading already names the kind. */
  iconOnly?: boolean;
}

export function EvidenceTag({ kind, size = 'md', iconOnly = false, className, ...rest }: EvidenceTagProps) {
  const m = META[kind];
  if (iconOnly) {
    const { icon: Icon, tone } = ICONS[kind];
    return (
      <span data-evidence={kind} title={m.hint} className={cn('inline-flex shrink-0 items-center', tone, className)} {...rest}>
        <Icon aria-hidden="true" className="h-4 w-4" />
        <span className="sr-only">{m.label}</span>
      </span>
    );
  }
  return (
    <span
      data-evidence={kind}
      title={m.hint}
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full font-semibold leading-none',
        sizes[size],
        m.cls,
        className,
      )}
      {...rest}
    >
      <span aria-hidden="true" className="font-bold">{m.glyph}</span>
      {m.label}
    </span>
  );
}
