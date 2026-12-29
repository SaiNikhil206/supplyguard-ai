import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

const GROUPS = ['Supplier safeguard', 'Governance'];
const ADMIN_LINKS: [string, string][] = [
  ['Overview', '/'],
  ['My work', '/my-work'],
  ['Suppliers', '/suppliers'],
  ['Risk Command Center', '/risk'],
  ['Recommendations', '/recommendations'],
  ['Approvals', '/approvals'],
  ['What-if', '/what-if'],
  ['Supplier Lifecycle', '/lifecycle'],
  ['Integration Center', '/integrations'],
  ['Audit Center', '/audit'],
  ['Reconciliation', '/reconciliation'],
  ['AI Usage & Billing', '/admin/ai-usage'],
  ['Settings', '/settings'],
];

describe('app shell (authenticated)', () => {
  beforeEach(async () => {
    // jsdom is 1024px wide, which would start the sidebar collapsed; these tests want it expanded.
    localStorage.setItem('sg.sidebar.collapsed', '0');
    await loginAs('admin');
  });

  it('renders one flat nav with every group and link, and no Agents item', async () => {
    renderWithProviders({ path: '/' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    for (const [name, href] of ADMIN_LINKS) {
      expect(within(nav).getByRole('link', { name })).toHaveAttribute('href', href);
    }
    for (const g of GROUPS) expect(within(nav).getByText(g)).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Agents' })).not.toBeInTheDocument();
  });

  it.each(['/', '/suppliers', '/risk', '/approvals', '/lifecycle', '/integrations', '/audit', '/settings', '/admin/ai-usage', '/profile'])(
    'keeps every nav group visible on %s',
    async (path) => {
      renderWithProviders({ path });
      const nav = await screen.findByRole('navigation', { name: 'Main' });
      for (const g of GROUPS) expect(within(nav).getByText(g)).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Risk Command Center' })).toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Integration Center' })).toBeInTheDocument();
    },
  );

  it('clicking a Governance item keeps the Supplier safeguard items and moves the highlight', async () => {
    renderWithProviders({ path: '/' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Integration Center' }));
    expect(await screen.findByRole('heading', { level: 1, name: /Integration/ })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Risk Command Center' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Integration Center' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Risk Command Center' })).not.toHaveAttribute('aria-current');
  });

  it('collapses to coloured icons with accessible names, and remembers the choice', async () => {
    const { unmount } = renderWithProviders({ path: '/' });
    await userEvent.click(await screen.findByRole('button', { name: 'Collapse sidebar' }));
    const aside = screen.getByLabelText('Sidebar');
    expect(aside).toHaveAttribute('data-collapsed', 'true');
    const nav = within(aside).getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link')).toHaveLength(ADMIN_LINKS.length);
    expect(within(nav).getByRole('link', { name: 'Risk Command Center' })).toBeInTheDocument();
    expect(localStorage.getItem('sg.sidebar.collapsed')).toBe('1');
    unmount();
    renderWithProviders({ path: '/' });
    expect(await screen.findByRole('button', { name: 'Expand sidebar' })).toBeInTheDocument();
  });

  it('header has no synthetic-data chip and no search / Ctrl+K palette', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('button', { name: 'Toggle menu' });
    expect(screen.queryByText(/Illustrative synthetic data/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /search/i })).not.toBeInTheDocument();
    await userEvent.keyboard('{Control>}k{/Control}');
    expect(screen.queryByPlaceholderText(/Search/)).not.toBeInTheDocument();
  });

  it('theme toggle switches the dark class and remembers it', async () => {
    renderWithProviders({ path: '/' });
    await userEvent.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'));
    expect(localStorage.getItem('sg-theme')).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    await waitFor(() => expect(document.documentElement).not.toHaveClass('dark'));
  });

  it('user menu: no chevron; Profile, Settings, theme and Logout', async () => {
    renderWithProviders({ path: '/' });
    const trigger = await screen.findByRole('button', { name: /user menu$/ });
    expect(trigger.querySelector('svg')).toBeNull();
    // Label in Name (WCAG 2.5.3): the visible name and company come first in the button's name.
    // As axe reads it: all the text the button draws, in order, punctuation aside.
    const words = (s: string | null) => (s ?? '').replace(/\W+/g, ' ').trim().toLowerCase();
    expect(words(trigger.textContent)).not.toBe('');
    expect(words(trigger.getAttribute('aria-label'))).toContain(words(trigger.textContent));
    await userEvent.click(trigger);
    const menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Profile' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Settings' })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /theme/i })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument();
  });

  it('user menu Profile opens /profile', async () => {
    const { router } = renderWithProviders({ path: '/' });
    await userEvent.click(await screen.findByRole('button', { name: /user menu$/ }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Profile' }));
    expect(router.state.location.pathname).toBe('/profile');
  });

  it('mobile nav opens in a sheet, Escape closes it, and a skip link targets main', async () => {
    renderWithProviders({ path: '/' });
    const toggle = await screen.findByRole('button', { name: 'Toggle menu' });
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main');
    expect(document.getElementById('main')).toBeInTheDocument();
    expect(screen.getByLabelText('Sidebar')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByRole('navigation', { name: 'Mobile' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument();
  });

  it('shows NotFound for unknown path', async () => {
    renderWithProviders({ path: '/nope' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });

  it('serves the lifecycle page to an admin', async () => {
    renderWithProviders({ path: '/lifecycle' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Supplier Lifecycle' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Pipeline' })).toBeInTheDocument();
  });

  it('AI usage page renders for an admin', async () => {
    renderWithProviders({ path: '/admin/ai-usage' });
    expect(await screen.findByRole('heading', { level: 1, name: 'AI Usage & Billing' })).toBeInTheDocument();
  });
});

describe('role gating', () => {
  beforeEach(() => localStorage.setItem('sg.sidebar.collapsed', '0'));

  it('AI usage is ADMIN only: manager gets no access and no nav link', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/admin/ai-usage' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    renderWithProviders({ path: '/' });
    const navs = await screen.findAllByRole('navigation', { name: 'Main' });
    for (const nav of navs) {
      expect(within(nav).queryByRole('link', { name: 'AI Usage & Billing' })).not.toBeInTheDocument();
      expect(within(nav).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
      expect(within(nav).getByRole('link', { name: 'Supplier Lifecycle' })).toBeInTheDocument();
    }
  });
});
