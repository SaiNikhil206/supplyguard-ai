import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import type { BadgeSize } from './Badge';

export type EvidenceKind = 'FACT' | 'ESTIMATE' | 'ASSUMPTION' | 'MISSING_DATA';

// Each kind differs in text label, glyph AND border style - never colour alone.
const META: Record<EvidenceKind, { label: string; glyph: string; cls: string; hint: string }> = {
  FACT: {
    label: 'Fact',
    glyph: '✓',
    cls: 'border border-solid border-emerald-600/40 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/10 dark:text-emerald-300',
    hint: 'Verified from source data',
  },
  ESTIMATE: {
    label: 'Estimate',
    glyph: '≈',
    cls: 'border border-dashed border-sky-600/50 bg-sky-50 text-sky-700 dark:border-sky-400/50 dark:bg-sky-500/10 dark:text-sky-300',
    hint: 'Calculated or predicted',
  },
  ASSUMPTION: {
    label: 'Assumption',
    glyph: '?',
    cls: 'border border-dotted border-amber-600/60 bg-amber-50 text-amber-800 dark:border-amber-400/60 dark:bg-amber-500/10 dark:text-amber-300',
    hint: 'Assumed, not verified',
  },
  MISSING_DATA: {
    label: 'Missing data',
    glyph: '∅',
    cls: 'border-[3px] border-double border-rose-600/50 bg-transparent text-rose-700 dark:border-rose-400/50 dark:text-rose-300',
    hint: 'Data not available',
  },
};
const sizes: Record<BadgeSize, string> = {
  sm: 'min-h-5 gap-1 px-2 text-[11px]',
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
