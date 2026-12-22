import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn with the v4 custom names', () => {
  it('keeps a custom font size next to a text colour', () => {
    expect(cn('text-13 text-muted')).toBe('text-13 text-muted');
  });
  it('lets a later font size win', () => {
    expect(cn('text-13', 'text-sm')).toBe('text-sm');
  });
  it('treats custom shadows as one group', () => {
    expect(cn('shadow-soft', 'shadow-lift')).toBe('shadow-lift');
  });
});
