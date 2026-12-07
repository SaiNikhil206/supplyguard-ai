import { legacyPathToHashUrl, rewriteLegacyPathUrl } from './hashBootstrap';

describe('legacyPathToHashUrl', () => {
  it.each([
    [{ pathname: '/risk', search: '?case=RC-000045', hash: '' }, '/#/risk?case=RC-000045'],
    [
      { pathname: '/agents/supplier-safeguard/risk', search: '?case=RC-000045', hash: '' },
      '/#/agents/supplier-safeguard/risk?case=RC-000045',
    ],
    [{ pathname: '/suppliers/S-1', search: '?tab=risk', hash: '#notes' }, '/#/suppliers/S-1?tab=risk#notes'],
    [{ pathname: '/', search: '?tab=x', hash: '' }, '/#/?tab=x'],
    [{ pathname: '/index.html', search: '', hash: '' }, null],
    [{ pathname: '/', search: '', hash: '' }, null],
    [{ pathname: '/', search: '', hash: '#main' }, null],
    [{ pathname: '/', search: '', hash: '#/risk/RC-000045' }, null],
    [{ pathname: '/', search: '?x=1', hash: '#/risk' }, null],
  ])('%j', (loc, expected) => {
    expect(legacyPathToHashUrl(loc)).toBe(expected);
  });
});

describe('rewriteLegacyPathUrl', () => {
  it('replaces history state with the hash URL', () => {
    const replaceState = vi.fn();
    const done = rewriteLegacyPathUrl({ pathname: '/risk', search: '?case=RC-000045', hash: '' }, { replaceState });
    expect(done).toBe(true);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/#/risk?case=RC-000045');
  });

  it('does nothing for hash routes', () => {
    const replaceState = vi.fn();
    expect(rewriteLegacyPathUrl({ pathname: '/', search: '', hash: '#/risk' }, { replaceState })).toBe(false);
    expect(replaceState).not.toHaveBeenCalled();
  });
});
