import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { setAgentStatus } from '@/mocks/agents';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { clearTokens } from '@/api/tokens';

describe('Agent hub', () => {
  beforeEach(async () => {
    await loginAs('admin');
    localStorage.setItem('sg.sidebar.collapsed', '0');
  });

  it('renders a card per agent and no agent sidebar items', async () => {
    renderWithProviders({ path: '/agents' });
    expect(await screen.findByTestId('agent-card-supplier-safeguard')).toHaveTextContent('Supplier Safeguard');
    expect(screen.getByTestId('agent-card-supplier-lifecycle')).toHaveTextContent('Supplier Lifecycle Management');
    expect(screen.getAllByText('Active')).toHaveLength(2);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).queryByRole('link', { name: /Supplier Intelligence/ })).not.toBeInTheDocument();
    expect(within(nav).queryByTestId('nav-block-agent')).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Agents' })).toHaveClass('bg-primary');
    expect(within(nav).getByRole('link', { name: /Audit Center/ })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('navigation', { name: 'Location' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'All agents' })).not.toBeInTheDocument();
  });

  it('clicking Safeguard opens /suppliers', async () => {
    const { router } = renderWithProviders({ path: '/agents' });
    await userEvent.click(await screen.findByTestId('agent-card-supplier-safeguard'));
    expect(router.state.location.pathname).toBe('/suppliers');
  });

  it('clicking Lifecycle opens its placeholder with the lifecycle sidebar', async () => {
    const { router } = renderWithProviders({ path: '/agents' });
    await userEvent.click(await screen.findByTestId('agent-card-supplier-lifecycle'));
    expect(router.state.location.pathname).toBe('/agents/supplier-lifecycle/onboarding');
    expect(await screen.findByRole('heading', { level: 1, name: 'Onboarding' })).toBeInTheDocument();
    expect(screen.getByText(/coming soon/i)).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    for (const l of ['Onboarding', 'Qualification', 'Performance', 'Offboarding']) {
      expect(within(nav).getByRole('link', { name: l })).toBeInTheDocument();
    }
    expect(within(nav).queryByRole('link', { name: /Risk Command Center/ })).not.toBeInTheDocument();
  });

  it('Safeguard pages show an agent block with only its 5 screens', async () => {
    renderWithProviders({ path: '/suppliers' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const block = within(nav).getByTestId('nav-block-agent');
    expect(block).toHaveTextContent('Supplier Safeguard');
    expect(await within(block).findByText('Active')).toBeInTheDocument();
    const names = within(block).getAllByRole('link').map((l) => l.textContent);
    expect(names).toEqual(['Supplier Intelligence', 'Risk Command Center', 'AI Recommendations', 'Approval Center', 'What-if Simulator']);
    expect(within(nav).queryByRole('link', { name: /Onboarding/ })).not.toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Agents' })).toHaveClass('bg-primary');
    expect(within(nav).getByRole('link', { name: 'Overview' })).not.toHaveClass('bg-primary');
    const crumbs = screen.getByRole('navigation', { name: 'Location' });
    expect(crumbs).toHaveTextContent('AgentsSupplier SafeguardSuppliers');
  });

  it('Lifecycle pages show the lifecycle agent block', async () => {
    renderWithProviders({ path: '/agents/supplier-lifecycle/onboarding' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const block = within(nav).getByTestId('nav-block-agent');
    expect(block).toHaveTextContent('Supplier Lifecycle Management');
    expect(within(block).getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Onboarding',
      'Qualification',
      'Performance',
      'Offboarding',
    ]);
  });

  it('hides Settings for non-admins and keeps Govern global', async () => {
    clearTokens();
    await loginAs('viewer');
    renderWithProviders({ path: '/agents' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Audit Center' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it.each(['/', '/agents', '/suppliers', '/risk', '/audit', '/agents/supplier-lifecycle/performance'])(
    'no duplicate nav labels on %s',
    async (path) => {
      renderWithProviders({ path });
      const nav = await screen.findByRole('navigation', { name: 'Main' });
      const labels = within(nav).getAllByRole('link').map((l) => l.textContent);
      expect(new Set(labels).size).toBe(labels.length);
    },
  );

  it('shows loading, then the empty state', async () => {
    server.use(http.get('*/agents', () => HttpResponse.json([])));
    renderWithProviders({ path: '/agents' });
    expect(await screen.findByTestId('agents-loading')).toBeInTheDocument();
    expect(await screen.findByText('No agents available')).toBeInTheDocument();
  });

  it('shows an error state', async () => {
    server.use(http.get('*/agents', () => HttpResponse.json({ detail: 'boom' }, { status: 500 })));
    renderWithProviders({ path: '/agents' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load agents');
  });

  it('marks paused and blocked agents with their reason', async () => {
    setAgentStatus('supplier-safeguard', 'PAUSED', 'Maintenance window');
    setAgentStatus('supplier-lifecycle', 'BLOCKED', 'Missing ERP credentials');
    renderWithProviders({ path: '/agents' });
    const a = await screen.findByTestId('agent-card-supplier-safeguard');
    expect(within(a).getByText('Paused')).toBeInTheDocument();
    expect(within(a).getByText('Maintenance window')).toBeInTheDocument();
    const b = screen.getByTestId('agent-card-supplier-lifecycle');
    expect(within(b).getByText('Blocked')).toBeInTheDocument();
    expect(within(b).getByText('Missing ERP credentials')).toBeInTheDocument();
  });

  it('bare agent base URLs redirect to the first screen', async () => {
    const a = renderWithProviders({ path: '/agents/supplier-lifecycle' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Onboarding' })).toBeInTheDocument();
    expect(a.router.state.location.pathname).toBe('/agents/supplier-lifecycle/onboarding');
    a.unmount();
    const b = renderWithProviders({ path: '/agents/supplier-safeguard' });
    await screen.findByRole('navigation', { name: 'Main' });
    expect(b.router.state.location.pathname).toBe('/suppliers');
  });

  it('shows an unknown status as Unknown, not Active', async () => {
    server.use(
      http.get('*/agents', () =>
        HttpResponse.json([{ id: 'supplier-safeguard', name: 'Supplier Safeguard', description: 'api desc', status: 'WEIRD' }]),
      ),
    );
    renderWithProviders({ path: '/agents' });
    const card = await screen.findByTestId('agent-card-supplier-safeguard');
    expect(within(card).getByText('Unknown')).toBeInTheDocument();
    expect(within(card).queryByText('Active')).not.toBeInTheDocument();
    expect(within(card).getByText('api desc')).toBeInTheDocument();
  });

  it('breadcrumb agent crumb links to the first screen', async () => {
    renderWithProviders({ path: '/agents/supplier-lifecycle/performance' });
    const crumbs = await screen.findByRole('navigation', { name: 'Location' });
    expect(within(crumbs).getByRole('link', { name: 'Supplier Lifecycle Management' })).toHaveAttribute(
      'href',
      '/agents/supplier-lifecycle/onboarding',
    );
    expect(within(crumbs).getByRole('link', { name: 'Agents' })).toHaveAttribute('href', '/agents');
    expect(within(crumbs).queryByText('Workspace')).not.toBeInTheDocument();
  });
});
