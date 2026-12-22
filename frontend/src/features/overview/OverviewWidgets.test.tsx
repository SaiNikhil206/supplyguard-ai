import { cloneElement, type ReactElement } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { riskCaseList } from '@/mocks/fixtures';

vi.mock('recharts', async (orig) => {
  const actual = await orig<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      cloneElement(children as ReactElement<{ width: number; height: number }>, { width: 600, height: 256 }),
  };
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub);

const API = '*/api/v1';

describe('Executive Overview widgets', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders case and supplier widgets with text alternatives', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });
    const rail = screen.getByRole('list', { name: 'Risk cases by status' });
    expect(within(rail).getAllByRole('listitem')).toHaveLength(7);
    expect(within(rail).getByText('Pending approval').closest('li')).toHaveTextContent('Pending approval1');
    for (const label of ['Execution failed', 'Rejected', 'Closed']) {
      expect(screen.getAllByRole('term').some((t) => t.textContent === label)).toBe(true);
    }
    expect(screen.getByRole('list', { name: 'Top suppliers by exposure' })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Stacked bar of suppliers by risk level' })).toBeInTheDocument();
    expect(screen.getByText(/^Open cases by severity: /)).toBeInTheDocument();
    expect(screen.getByText(/^Suppliers by risk level: /)).toBeInTheDocument();
  });

  it('switches the supplier mix between category and region', async () => {
    renderWithProviders({ path: '/' });
    const user = userEvent.setup();
    expect(await screen.findByRole('list', { name: 'Suppliers by category' })).toHaveTextContent('Electronics');
    await user.click(screen.getByRole('button', { name: 'Region' }));
    expect(screen.getByRole('button', { name: 'Region' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('list', { name: 'Suppliers by country' }).children).toHaveLength(6);
    expect(screen.getByRole('heading', { level: 2, name: 'Suppliers by region' })).toBeInTheDocument();
  });

  it('links pending approvals to the case and to /approvals, and the feed to the case', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/' });
    const pending = await screen.findByRole('heading', { name: 'Pending approvals' });
    const card = pending.closest('section') as HTMLElement;
    expect(await within(card).findByRole('link', { name: 'Review and decide' })).toHaveAttribute('href', '/approvals?case=RC-000045');
    expect(within(card).getByRole('link', { name: riskCaseList[0].title })).toHaveAttribute('href', '/risk/RC-000045');
    expect(within(card).getByRole('link', { name: 'All approvals' })).toHaveAttribute('href', '/approvals');
    expect(within(card).getByText(/^Waiting /)).toBeInTheDocument();
    expect(within(card).getByText('₹12,50,000')).toBeInTheDocument();
    const feed = screen.getByRole('heading', { name: 'Latest disruptions' }).closest('section') as HTMLElement;
    const links = await waitFor(() => {
      const l = within(feed).getAllByRole('link').filter((a) => a.getAttribute('href')?.startsWith('/risk?case='));
      expect(l.length).toBeGreaterThan(0);
      return l;
    });
    expect(links[0]).toHaveAttribute('href', `/risk?case=${riskCaseList.reduce((a, b) => (a.created_at > b.created_at ? a : b)).id}`);
  });

  it('counts the wait from the last update and lists further cases with their supplier', async () => {
    const ago = (days: number) => new Date(Date.now() - days * 86_400_000 - 60_000).toISOString();
    const first = { ...riskCaseList[0], created_at: ago(10), updated_at: ago(3) };
    const second = { ...riskCaseList[1], status: 'PENDING_APPROVAL' as const };
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ count: 2, next: null, previous: null, results: [first, second] })));
    renderWithProviders({ path: '/' });
    const card = (await screen.findByRole('heading', { name: 'Pending approvals' })).closest('section') as HTMLElement;
    expect(await within(card).findByText('Waiting 3 days')).toBeInTheDocument();
    const row = within(card).getByRole('link', { name: new RegExp(second.title) });
    expect(row).toHaveAttribute('href', `/approvals?case=${second.id}`);
    expect(within(row).getByText(second.supplier_name ?? second.supplier_id)).toBeInTheDocument();
    expect(row).toHaveAccessibleName(/Medium severity/);
  });

  it('shows at most three further cases; the header counts them all and links to all approvals', async () => {
    const results = [0, 1, 2, 3, 4].map((i) => ({ ...riskCaseList[0], id: `RC-00010${i}`, title: `Waiting case ${i}` }));
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ count: 5, next: null, previous: null, results })));
    renderWithProviders({ path: '/' });
    const card = (await screen.findByRole('heading', { name: 'Pending approvals' })).closest('section') as HTMLElement;
    await waitFor(() => expect(within(card).getByTestId('pending-count')).toHaveTextContent('5'));
    expect(within(card).getAllByRole('listitem')).toHaveLength(3);
    expect(within(card).getByRole('link', { name: 'All approvals' }).closest('header')).not.toBeNull();
  });

  it('shows an error with retry in the case widgets only when risk-cases fails', async () => {
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ error: { code: 'DOWNSTREAM_ERROR', message: 'x' } }, { status: 500 })));
    renderWithProviders({ path: '/' });
    expect((await screen.findAllByRole('button', { name: 'Retry' })).length).toBeGreaterThan(0);
    expect(await screen.findByText('₹23,70,000')).toBeInTheDocument();
  });

  it('shows empty states when there are no cases', async () => {
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })));
    renderWithProviders({ path: '/' });
    expect(await screen.findByText('No open cases')).toBeInTheDocument();
    expect(screen.getByTestId('pending-count')).toHaveTextContent('0');
    // The seven stages still show, with zeros, and the footer says why.
    const stages = screen.getByRole('list', { name: 'Risk cases by status' });
    expect(within(stages).getAllByRole('listitem')).toHaveLength(7);
    expect(within(stages).getAllByText('0')).toHaveLength(7);
    expect(screen.getByText('No risk cases yet. Cases appear when a disruption is detected.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No disruptions recorded yet' })).toBeInTheDocument();
  });

  it('starts a short disruption list at the top and says more will appear; one case is singular', async () => {
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ count: 1, next: null, previous: null, results: [riskCaseList[0]] })));
    renderWithProviders({ path: '/' });
    const feed = (await screen.findByRole('heading', { name: 'Latest disruptions' })).closest('section') as HTMLElement;
    expect(await within(feed).findByText('New disruptions appear here as soon as they are detected.')).toBeInTheDocument();
    expect(within(feed).getAllByRole('listitem')).toHaveLength(1);
    expect(within(feed).getByRole('list')).not.toHaveClass('justify-around');
    expect(await screen.findByText('open case')).toBeInTheDocument();
    expect(screen.queryByText('open cases')).not.toBeInTheDocument();
  });

  it('offers the decision only to the role that can decide', async () => {
    renderWithProviders({ path: '/' });
    const card = (await screen.findByRole('heading', { name: 'Pending approvals' })).closest('section') as HTMLElement;
    expect(await within(card).findByRole('link', { name: 'View approval' })).toHaveAttribute('href', '/approvals?case=RC-000045');
    expect(within(card).queryByRole('link', { name: 'Review and decide' })).not.toBeInTheDocument();
  });
});
