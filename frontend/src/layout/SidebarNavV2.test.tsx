import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

const V2_KEY = 'sg.sidebar.v2:USR-1';
const PINS_KEY = 'sg.sidebar.v2.pins:USR-1';
const GROUPS_KEY = 'sg.sidebar.v2.groups:USR-1';

/** Serious/critical axe findings. jsdom has no layout, so colour contrast is covered by contrast.test.ts instead. */
async function violations(el: HTMLElement) {
  const results = await axe(el, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
}

async function shellV2(path = '/') {
  const utils = renderWithProviders({ path });
  const nav = await screen.findByRole('navigation', { name: 'Main' });
  return { ...utils, nav };
}

describe('SidebarNavV2 (R-33 beta)', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('sg.sidebar.collapsed', '0');
    localStorage.setItem(V2_KEY, '1');
    await loginAs('admin');
  });

  it('is off by default and the user-menu toggle switches without reload and persists', async () => {
    localStorage.removeItem(V2_KEY);
    const user = userEvent.setup();
    const { nav } = await shellV2();
    expect(nav).not.toHaveAttribute('data-sidebar-version');
    expect(screen.queryByTestId('beta-chip')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /user menu$/ }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: /Try new sidebar \(beta\)/ }));
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Main' })).toHaveAttribute('data-sidebar-version', 'v2'));
    expect(screen.getByTestId('beta-chip')).toHaveTextContent('Beta');
    expect(localStorage.getItem(V2_KEY)).toBe('1');

    await user.click(screen.getByRole('button', { name: /user menu$/ }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: /Try new sidebar \(beta\)/ }));
    await waitFor(() => expect(screen.getByRole('navigation', { name: 'Main' })).not.toHaveAttribute('data-sidebar-version'));
    expect(localStorage.getItem(V2_KEY)).toBe('0');
  });

  it('renders every route with aria-current on the active page', async () => {
    const { nav } = await shellV2('/risk');
    for (const name of ['Overview', 'Suppliers', 'Risk Command Center', 'Approvals', 'Settings', 'AI Usage & Billing']) {
      expect(within(nav).getAllByRole('link', { name: new RegExp(`^${name.replace('&', '\\&')}`) })[0]).toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: 'Risk Command Center' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Suppliers' })).not.toHaveAttribute('aria-current');
  });

  it('hides role-gated items from a viewer', async () => {
    await loginAs('viewer');
    localStorage.setItem('sg.sidebar.v2:USR-3', '1');
    const { nav } = await shellV2();
    expect(within(nav).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'AI Usage & Billing' })).not.toBeInTheDocument();
  });

  it('filters pages, Enter opens the first match, Escape clears', async () => {
    const user = userEvent.setup();
    const { nav, router } = await shellV2();
    const input = within(nav).getByRole('searchbox', { name: 'Find a page' });
    await user.type(input, 'audit');
    expect(within(nav).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Suppliers' })).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'zzz');
    expect(within(nav).getByText(/No pages match/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');
    expect(within(nav).getByRole('link', { name: 'Suppliers' })).toBeInTheDocument();

    await user.type(input, 'integ{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/integrations'));
    expect(input).toHaveValue('');
  });

  it('collapses and expands groups with aria-expanded, and remembers it', async () => {
    const user = userEvent.setup();
    const { nav } = await shellV2();
    const header = within(nav).getByRole('button', { name: 'Governance' });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();

    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: 'Audit Center' })).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(GROUPS_KEY) ?? '{}')).toEqual({ Governance: false });

    await user.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(within(nav).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();
  });

  it('restores collapsed groups from storage', async () => {
    localStorage.setItem(GROUPS_KEY, JSON.stringify({ Governance: false }));
    const { nav } = await shellV2();
    expect(within(nav).getByRole('button', { name: 'Governance' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(nav).queryByRole('link', { name: 'Audit Center' })).not.toBeInTheDocument();
  });

  it('pins a page into a Pinned group and persists it', async () => {
    const user = userEvent.setup();
    const { nav, unmount } = await shellV2();
    expect(within(nav).queryByRole('button', { name: 'Pinned' })).not.toBeInTheDocument();
    await user.click(within(nav).getByRole('button', { name: 'Pin Audit Center' }));
    expect(within(nav).getByRole('button', { name: 'Pinned' })).toBeInTheDocument();
    // Shown twice: in Pinned and in its own group.
    expect(within(nav).getAllByRole('button', { name: 'Unpin Audit Center' })).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem(PINS_KEY) ?? '[]')).toEqual(['/audit']);

    unmount();
    const again = await shellV2();
    const pinned = within(again.nav).getByTestId('nav-group-Pinned');
    expect(within(pinned).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();

    await user.click(within(pinned).getByRole('button', { name: 'Unpin Audit Center' }));
    expect(within(again.nav).queryByTestId('nav-group-Pinned')).not.toBeInTheDocument();
  });

  it('survives corrupt storage', async () => {
    localStorage.setItem(PINS_KEY, '{not json');
    localStorage.setItem(GROUPS_KEY, '"x"');
    const { nav } = await shellV2();
    expect(within(nav).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();
  });

  it('shows count badges from the mock data', async () => {
    const { nav } = await shellV2();
    await waitFor(() => expect(within(nav).getAllByTestId('nav-badge').length).toBeGreaterThan(0));
    const approvals = within(nav).getByRole('link', { name: /^Approvals, \d+ waiting for approval/ });
    expect(approvals).toBeInTheDocument();
  });

  it('drops a badge whose refresh failed', async () => {
    const { nav, client } = await shellV2();
    await within(nav).findByRole('link', { name: /^Approvals, \d+ waiting for approval/ });
    server.use(http.get('*/api/v1/risk-cases', () => HttpResponse.json({}, { status: 500 })));
    await client.refetchQueries({ queryKey: ['risk-cases', 'nav-badge'] });
    await waitFor(() => expect(within(nav).queryByRole('link', { name: /waiting for approval/ })).not.toBeInTheDocument());
  });

  it('collapsed rail: group fly-out opens on focus and works with the keyboard', async () => {
    localStorage.setItem('sg.sidebar.collapsed', '1');
    const user = userEvent.setup();
    const { nav } = await shellV2();
    const group = within(nav).getByRole('button', { name: 'Governance' });
    expect(group).toHaveAttribute('aria-expanded', 'false');

    group.focus();
    const fly = await screen.findByTestId('rail-flyout-Governance');
    expect(group).toHaveAttribute('aria-expanded', 'true');
    expect(within(fly).getByRole('link', { name: /Supplier Lifecycle/ })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(within(fly).getByRole('link', { name: /Supplier Lifecycle/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(within(fly).getByRole('link', { name: 'Integration Center' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(group).toHaveFocus();
    expect(screen.queryByTestId('rail-flyout-Governance')).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(within(await screen.findByTestId('rail-flyout-Governance')).getByRole('link', { name: /Supplier Lifecycle/ })).toHaveFocus();
  });

  it('arrow keys move between items inside the expanded nav', async () => {
    const user = userEvent.setup();
    const { nav } = await shellV2();
    const search = within(nav).getByRole('searchbox', { name: 'Find a page' });
    search.focus();
    await user.keyboard('{ArrowDown}');
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(within(nav).getByRole('link', { name: 'My work' })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(within(nav).getByRole('button', { name: 'Supplier safeguard' })).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(within(nav).getByRole('button', { name: 'Supplier safeguard' })).toHaveAttribute('aria-expanded', 'false');
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(within(nav).getByRole('link', { name: 'Suppliers' })).toHaveFocus();
  });

  it('bottom user card shows who you are with quick links', async () => {
    const { nav } = await shellV2();
    expect(nav).toBeInTheDocument();
    const card = screen.getByTestId('sidebar-user-card');
    expect(within(card).getByText('Asha Admin')).toBeInTheDocument();
    for (const name of ['Profile', 'Help / Restart tour', /theme/, 'Logout']) {
      expect(within(card).getByRole('button', { name })).toBeInTheDocument();
    }
    expect(within(card).getByText('by EasyStepIn')).toBeInTheDocument();
  });

  it('has no axe violations (expanded and collapsed)', async () => {
    const { container, unmount } = await shellV2();
    await waitFor(() => expect(screen.getAllByTestId('nav-badge').length).toBeGreaterThan(0));
    expect(await violations(container.ownerDocument.body)).toEqual([]);
    unmount();

    localStorage.setItem('sg.sidebar.collapsed', '1');
    const again = await shellV2();
    again.nav.querySelector<HTMLElement>('button')?.focus();
    await screen.findByTestId(/rail-flyout-/);
    expect(await violations(again.container.ownerDocument.body)).toEqual([]);
  });
});
