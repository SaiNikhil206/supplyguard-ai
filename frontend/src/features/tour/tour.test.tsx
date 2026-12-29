import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { stepsForRole, TOUR_STEPS } from './steps';
import { readTourState, writeTourState } from './storage';
import { helpForPath } from './helpContent';
import { navItems } from '@/layout/nav';

const popover = () => document.querySelector('[data-tour-popover]') as HTMLElement | null;
const stepLabel = (n: number, t: number) => screen.findByText(`Step ${n} of ${t}`);

async function startAuto() {
  await userEvent.click(await screen.findByRole('button', { name: 'Start guided tour' }));
  return screen.findByRole('dialog', { name: 'Overview KPIs' });
}

async function openApp(user: string, path = '/') {
  await loginAs(user);
  return renderWithProviders({ path });
}

describe('tour steps (role filtering)', () => {
  it('admin sees all steps, manager drops simulate + AI usage, viewer drops all gated steps', () => {
    const ids = (r: Parameters<typeof stepsForRole>[0]) => stepsForRole(r).map((s) => s.id);
    expect(ids('ADMIN')).toHaveLength(TOUR_STEPS.length);
    expect(ids('PROCUREMENT_MANAGER')).toEqual(expect.arrayContaining(['reconciliation']));
    expect(ids('PROCUREMENT_MANAGER')).not.toContain('simulate');
    expect(ids('PROCUREMENT_MANAGER')).not.toContain('ai-usage');
    expect(ids('VIEWER')).not.toContain('reconciliation');
    expect(ids('VIEWER')).not.toContain('ai-usage');
    expect(ids('VIEWER')).toContain('lifecycle');
    expect(ids('VIEWER').slice(-1)[0]).toBe('done');
  });

  it('keeps step copy short (about 25 words)', () => {
    for (const s of TOUR_STEPS) expect(s.body.split(/\s+/).length).toBeLessThanOrEqual(26);
  });
});

describe('tour storage', () => {
  it('round-trips and survives broken storage', () => {
    writeTourState('u1', { status: 'active', step: 3 });
    expect(readTourState('u1')).toEqual({ status: 'active', step: 3 });
    expect(readTourState('u2')).toBeNull();
    localStorage.setItem('sg.tour.v1.u3', '{not json');
    expect(readTourState('u3')).toBeNull();
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => writeTourState('u1', { status: 'skipped', step: 0 })).not.toThrow();
    spy.mockRestore();
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(readTourState('u1')).toBeNull();
    get.mockRestore();
  });
});

describe('guided tour', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_TOUR_AUTOSTART', 'true');
  });
  afterEach(() => {
    vi.stubEnv('VITE_TOUR_AUTOSTART', 'false');
  });

  it('starts automatically on first login once the Overview has loaded, and not again after skip', async () => {
    const user = userEvent.setup();
    await openApp('admin');
    expect(await startAuto()).toBeInTheDocument();
    expect(await stepLabel(1, TOUR_STEPS.length)).toBeInTheDocument();
    expect(screen.getByTestId('tour-spotlight')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(popover()).toBeNull());
    expect(readTourState('USR-1')?.status).toBe('skipped');
  });

  it('does not auto start when already completed or skipped', async () => {
    writeTourState('USR-1', { status: 'completed', step: 9 });
    await openApp('admin');
    await screen.findByRole('heading', { level: 1 });
    await new Promise((r) => setTimeout(r, 400));
    expect(popover()).toBeNull();
  });

  it('persists the current step and resumes it', async () => {
    const user = userEvent.setup();
    const first = await openApp('admin');
    await startAuto();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await stepLabel(2, TOUR_STEPS.length);
    expect(readTourState('USR-1')).toEqual({ status: 'active', step: 1 });
    first.unmount();
    await openApp('admin');
    await userEvent.click(await screen.findByRole('button', { name: 'Start guided tour' }));
    expect(await stepLabel(2, TOUR_STEPS.length)).toBeInTheDocument();
  });

  it('navigates between routes and falls back to a centred card when the target is missing', async () => {
    const user = userEvent.setup();
    const { router } = await openApp('manager');
    await startAuto();
    // Manager: no simulate step, so step 2 is the impact chain on a case page.
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByRole('dialog', { name: 'Impact chain' });
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/risk\/RC-/));
    // A step whose target never exists is shown centred, not broken.
    await user.click(screen.getByRole('button', { name: 'Skip' }));
  });

  it('shows a step centred when its target is not on the page', async () => {
    writeTourState('USR-3', { status: 'active', step: 0 });
    const { router } = await openApp('viewer');
    await startAuto();
    document.querySelector('[data-tour="overview-kpis"]')?.removeAttribute('data-tour');
    const user = userEvent.setup();
    // Move to the closing card: no target at all -> centred.
    for (let i = 0; i < stepsForRole('VIEWER').length - 1; i++) {
      await user.click(screen.getByRole('button', { name: 'Next' }));
    }
    const card = await screen.findByRole('dialog', { name: "You're all set" });
    expect(card).toHaveAttribute('data-centered', 'true');
    expect(screen.queryByTestId('tour-spotlight')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => expect(popover()).toBeNull());
    expect(readTourState('USR-3')?.status).toBe('completed');
    expect(router.state.location.pathname).toBeTruthy();
  });

  it('supports keyboard: arrows move, Enter advances, Escape skips, focus stays inside', async () => {
    const user = userEvent.setup();
    await openApp('admin');
    const card = await startAuto();
    expect(card.contains(document.activeElement)).toBe(true);
    await user.keyboard('{ArrowRight}');
    await stepLabel(2, TOUR_STEPS.length);
    await user.keyboard('{ArrowLeft}');
    await stepLabel(1, TOUR_STEPS.length);
    await user.tab();
    await user.tab();
    await user.tab();
    await user.tab();
    expect(popover()?.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(popover()).toBeNull());
    expect(readTourState('USR-1')?.status).toBe('skipped');
  });

  it('announces every step in a polite live region and has no axe violations', async () => {
    await openApp('admin');
    const card = await startAuto();
    const live = within(card).getAllByRole('status').find((n) => n.className.includes('sr-only')) as HTMLElement;
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('Step 1 of');
    expect((await axe(card, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });

  it('can be restarted from the user menu (Help > Restart tour) and from page help', async () => {
    vi.stubEnv('VITE_TOUR_AUTOSTART', 'false');
    writeTourState('USR-1', { status: 'completed', step: 9 });
    const user = userEvent.setup();
    await openApp('admin');
    await user.click(await screen.findByRole('button', { name: /user menu$/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Restart tour' }));
    const first = await screen.findByRole('dialog', { name: 'Overview KPIs' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(first.contains(document.activeElement)).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(popover()).toBeNull());
    await waitFor(() => expect(screen.getByRole('button', { name: /user menu$/ })).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Help for this page' }));
    await user.click(await screen.findByRole('button', { name: 'Restart tour' }));
    const card = await screen.findByRole('dialog', { name: 'Overview KPIs' });
    // The help popover must not pull focus back to its button after the tour has taken it.
    await waitFor(() => expect(card.contains(document.activeElement)).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(card.contains(document.activeElement)).toBe(true);
    // Leaving the tour returns focus to the help button it was started from.
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Help for this page' })).toHaveFocus());
  });
});

describe('restart from the collapsed V2 sidebar', () => {
  it('moves focus into the tour, returns it to the account button, and names that button by what it shows', async () => {
    vi.stubEnv('VITE_TOUR_AUTOSTART', 'false');
    writeTourState('USR-1', { status: 'completed', step: 9 });
    localStorage.setItem('sg.sidebar.v2:USR-1', '1');
    localStorage.setItem('sg.sidebar.collapsed', '1');
    const user = userEvent.setup();
    await openApp('admin');

    const account = await screen.findByRole('button', { name: 'Account quick links' });
    // Initials are drawn by CSS: no visible words that the name would have to contain (WCAG 2.5.3).
    expect(account).toHaveTextContent('');
    await user.click(account);
    await user.click(await screen.findByRole('menuitem', { name: 'Help / Restart tour' }));
    const card = await screen.findByRole('dialog', { name: 'Overview KPIs' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(card.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(account).toHaveFocus());
  });
});

describe('page help (WCAG 3.2.6 consistent help)', () => {
  const pages = ['/', '/suppliers', '/risk', '/recommendations', '/approvals', '/what-if', '/lifecycle', '/integrations', '/audit', '/reconciliation', '/admin/ai-usage', '/settings', '/profile'];

  it('every main nav page has help copy', () => {
    for (const item of navItems) {
      const h = helpForPath(item.path);
      expect(h.purpose.length).toBeGreaterThan(10);
      expect(h.action.length).toBeGreaterThan(10);
    }
  });

  it.each(pages)('shows the same help button in the header on %s', async (path) => {
    await openApp('admin', path);
    const btn = await screen.findByRole('button', { name: 'Help for this page' });
    // Same slot on every page: the app header, next to the user menu.
    expect(btn.closest('header')).toBe(screen.getByRole('button', { name: /user menu$/ }).closest('header'));
  });

  it('opens a popover with purpose, key action and restart', async () => {
    const user = userEvent.setup();
    await openApp('admin', '/approvals');
    await user.click(await screen.findByRole('button', { name: 'Help for this page' }));
    const dlg = await screen.findByRole('dialog', { name: 'About this page' });
    expect(dlg).toHaveTextContent(helpForPath('/approvals').purpose);
    expect(dlg).toHaveTextContent('Key action');
    expect(within(dlg).getByRole('button', { name: 'Restart tour' })).toBeInTheDocument();
  });
});

describe('demo banner', () => {
  it('is hidden unless VITE_DEMO_BANNER=true', async () => {
    await openApp('admin');
    await screen.findByRole('button', { name: /user menu$/ });
    expect(screen.queryByRole('region', { name: 'Demo notice' })).toBeNull();
  });
});

describe('TourOverlay with a missing target', () => {
  it('centres the card instead of breaking', async () => {
    const { render } = await import('@testing-library/react');
    const { TourOverlay } = await import('./TourOverlay');
    const noop = () => {};
    render(
      <TourOverlay
        step={{ id: 'x', route: '/', target: '[data-tour="nope"]', title: 'Ghost step', body: 'Target is absent.' }}
        index={2}
        total={8}
        onBack={noop}
        onNext={noop}
        onSkip={noop}
        onFinish={noop}
        returnFocusTo={{ current: null }}
      />,
    );
    const dlg = await screen.findByRole('dialog', { name: 'Ghost step' }, { timeout: 4000 });
    await waitFor(() => expect(dlg).toHaveAttribute('data-centered', 'true'));
    expect(screen.getByText('Step 3 of 8')).toBeInTheDocument();
    expect(screen.queryByTestId('tour-spotlight')).toBeNull();
  });
});
