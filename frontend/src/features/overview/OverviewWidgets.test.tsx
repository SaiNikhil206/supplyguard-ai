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
    renderWithProviders({ path: '/' });
    const pending = await screen.findByRole('heading', { name: 'Pending approvals' });
    const card = pending.closest('section') as HTMLElement;
    expect(await within(card).findByRole('link', { name: 'Review case' })).toHaveAttribute('href', '/risk/RC-000045');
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
    expect(screen.getByText('No risk cases yet')).toBeInTheDocument();
    expect(screen.getByTestId('pending-count')).toHaveTextContent('0');
  });
});
