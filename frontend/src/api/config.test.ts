import { describe, expect, it } from 'vitest';
import { parseApiMock } from '@/config';

describe('parseApiMock', () => {
  it('unset, empty or anything else means the real backend (no mocks)', () => {
    expect(parseApiMock(undefined)).toBe(false);
    expect(parseApiMock('')).toBe(false);
    expect(parseApiMock('false')).toBe(false);
    expect(parseApiMock('1')).toBe(false);
  });
  it('only the literal "true" enables MSW', () => {
    expect(parseApiMock('true')).toBe(true);
  });
});
