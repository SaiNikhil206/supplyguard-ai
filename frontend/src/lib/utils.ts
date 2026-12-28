import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// Without this, tailwind-merge reads custom names as colours: `cn('text-13 text-muted')` would drop `text-13`.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['13'] }],
      shadow: [{ shadow: ['soft', 'raised', 'lift', 'dialog', 'button', 'glow'] }],
      duration: [{ duration: ['fast', 'slow', 'slower'] }],
    },
  },
});

/** Merge class names; later Tailwind utilities win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
