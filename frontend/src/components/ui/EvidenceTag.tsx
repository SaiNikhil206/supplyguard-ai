import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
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

export interface EvidenceTagProps extends HTMLAttributes<HTMLSpanElement> {
  kind: EvidenceKind;
  size?: BadgeSize;
}

export function EvidenceTag({ kind, size = 'md', className, ...rest }: EvidenceTagProps) {
  const m = META[kind];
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
