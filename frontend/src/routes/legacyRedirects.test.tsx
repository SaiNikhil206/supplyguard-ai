import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { legacyAgentTarget } from './legacyTarget';

describe('legacyAgentTarget', () => {
  it.each([
    ['/agents', '/'],
    ['/agents/', '/'],
    ['/agents/supplier-safeguard', '/suppliers'],
    ['/agents/supplier-safeguard/risk', '/risk'],
    ['/agents/supplier-safeguard/risk/RC-1', '/risk/RC-1'],
    ['/agents/supplier-safeguard/what-if', '/what-if'],
    ['/agents/supplier-safeguard/unknown', '/suppliers'],
    ['/agents/supplier-lifecycle', '/lifecycle'],
    ['/agents/supplier-lifecycle/onboarding', '/lifecycle'],
    ['/agents/whatever/else', '/'],
  ])('%s -> %s', (from, to) => {
    expect(legacyAgentTarget(from)).toBe(to);
  });
});

describe('legacy /agents URLs redirect to flat pages', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('/agents goes to Overview', async () => {
    const { router } = renderWithProviders({ path: '/agents' });
    await screen.findByRole('navigation', { name: 'Main' });
    expect(router.state.location.pathname).toBe('/');
  });

  it('keeps the query string on a safeguard page', async () => {
    const { router } = renderWithProviders({ path: '/agents/supplier-safeguard/risk?severity=HIGH' });
    await screen.findByRole('navigation', { name: 'Main' });
    expect(router.state.location.pathname).toBe('/risk');
    expect(router.state.location.search).toBe('?severity=HIGH');
  });

  it('old /risk?case=... deep links keep working through /agents too', async () => {
    const { router } = renderWithProviders({ path: '/agents/supplier-safeguard/risk?case=RC-1042' });
    await screen.findByRole('navigation', { name: 'Main' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/risk/RC-1042'));
  });

  it('bare agent URLs land on their first flat page', async () => {
    const a = renderWithProviders({ path: '/agents/supplier-safeguard' });
    await screen.findByRole('navigation', { name: 'Main' });
    expect(a.router.state.location.pathname).toBe('/suppliers');
    a.unmount();
    const b = renderWithProviders({ path: '/agents/supplier-lifecycle/performance?x=1' });
    await screen.findByRole('navigation', { name: 'Main' });
    expect(b.router.state.location.pathname).toBe('/lifecycle');
    expect(b.router.state.location.search).toBe('?x=1');
  });

  it('flat URLs with a query string still work directly', async () => {
    const { router } = renderWithProviders({ path: '/risk?case=RC-1' });
    await screen.findByRole('navigation', { name: 'Main' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/risk/RC-1'));
  });

  it.each(['/suppliers', '/approvals', '/recommendations', '/what-if'])(
    'keeps the query string on %s (flat and via /agents/supplier-safeguard)',
    async (page) => {
      const search = '?status=x&page=2';
      const flat = renderWithProviders({ path: `${page}${search}` });
      await screen.findByRole('navigation', { name: 'Main' });
      expect(flat.router.state.location.pathname).toBe(page);
      expect(flat.router.state.location.search).toBe(search);
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
      flat.unmount();

      const legacy = renderWithProviders({ path: `/agents/supplier-safeguard${page}${search}` });
      await screen.findByRole('navigation', { name: 'Main' });
      expect(legacy.router.state.location.pathname).toBe(page);
      expect(legacy.router.state.location.search).toBe(search);
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    },
  );
});
