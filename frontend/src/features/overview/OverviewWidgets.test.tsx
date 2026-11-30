import { cloneElement, type ReactElement } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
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
    expect(screen.getByRole('img', { name: 'Bar chart of risk cases by status' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bar chart of top suppliers by exposure' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Stacked bar of suppliers by risk level' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bar chart of suppliers by category' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Radial gauge of recovery rate' })).toBeInTheDocument();
    expect(screen.getByText(/^Open cases by severity: /)).toBeInTheDocument();
    expect(screen.getByText(/^Risk cases by status: /)).toBeInTheDocument();
  });

  it('links pending approvals to /approvals and the feed to the case', async () => {
    renderWithProviders({ path: '/' });
    const pending = await screen.findByRole('heading', { name: 'Pending approvals' });
    const card = pending.closest('section') as HTMLElement;
    expect(within(card).getByRole('link', { name: 'Open approvals' })).toHaveAttribute('href', '/approvals');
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
    expect(await screen.findByText('₹44,75,000.00')).toBeInTheDocument();
  });

  it('shows empty states when there are no cases', async () => {
    server.use(http.get(`${API}/risk-cases`, () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })));
    renderWithProviders({ path: '/' });
    expect(await screen.findByText('No open cases')).toBeInTheDocument();
    expect(screen.getByText('No risk cases yet')).toBeInTheDocument();
    expect(screen.getByTestId('pending-count')).toHaveTextContent('0');
  });
});
