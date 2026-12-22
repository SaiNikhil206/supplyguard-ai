import { cloneElement, type ReactElement } from 'react';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { dashboardSummary } from '@/mocks/fixtures';
import { compactInr, shortDate } from '@/lib/format';

// jsdom has no layout: give charts a fixed size.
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

describe('ExecutiveOverview', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders heading, 6 KPIs with formatted values and the risk link', async () => {
    renderWithProviders({ path: '/' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Executive Overview' })).toBeInTheDocument();
    const metrics = screen.getByRole('region', { name: 'Key metrics' });
    await within(metrics).findByText('₹44,75,000.00');
    await within(metrics).findByText('Active shipments');
    for (const l of ['Suppliers', 'Open POs', 'Active shipments', 'Exposure', 'Open risk cases', 'Recovered value']) {
      expect(within(metrics).getAllByText(l).length).toBeGreaterThan(0);
    }
    expect(within(metrics).getByText('₹21,00,000.00')).toBeInTheDocument();
    expect(within(metrics).getByText('23')).toBeInTheDocument();
    expect(within(metrics).getByRole('link', { name: /^Open risk cases/ })).toHaveAttribute('href', '/risk');
    expect(within(metrics).getByRole('link', { name: /^Suppliers.*12/ })).toHaveAttribute('href', '/suppliers');
    expect(dashboardSummary.open_cases).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: 'Area chart of exposure over time' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bar chart of open risk cases over time' })).toBeInTheDocument();
  });

  it('shows the hero values: exposure, delta, open cases, recovery rate and its links', async () => {
    renderWithProviders({ path: '/' });
    const hero = await screen.findByTestId('exposure-hero');
    expect(within(hero).getByText('₹44,75,000.00')).toBeInTheDocument();
    expect(within(hero).getByText(`since ${shortDate(dashboardSummary.exposure_trend[0].date)}, across 3 open cases`)).toBeInTheDocument();
    expect(within(hero).getByText('32%')).toBeInTheDocument();
    expect(within(hero).getByRole('img', { name: 'Bar showing a 32% recovery rate' })).toBeInTheDocument();
    expect(within(hero).getByRole('link', { name: 'Exposure' })).toHaveAttribute('href', '/risk');
    expect(within(hero).getByRole('link', { name: 'View recovered cases' })).toHaveAttribute('href', '/risk?status=RECOVERED');
  });

  it('gives each chart a text alternative with latest value and range', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Area chart of exposure over time' });
    expect(screen.getByText(/^Exposure: latest .* range .* to .*\.$/)).toBeInTheDocument();
    expect(screen.getByText(/^Open risk cases: latest .* range .* to .*\.$/)).toBeInTheDocument();
  });

  it('shows loading skeletons first', async () => {
    renderWithProviders({ path: '/' });
    expect(await screen.findByTestId('hero-skeleton')).toBeInTheDocument();
    expect(screen.getAllByTestId('stat-skeleton')).toHaveLength(4);
    expect(screen.getByTestId('chart-skeleton')).toBeInTheDocument();
  });

  it('shows error with correlation id and retry recovers', async () => {
    server.use(
      http.get(`${API}/dashboard/summary`, () =>
        HttpResponse.json(
          { error: { code: 'DOWNSTREAM_ERROR', message: 'Boom upstream', details: {}, correlation_id: 'cid-123' } },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders({ path: '/' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Boom upstream');
    expect(alert).toHaveTextContent('cid-123');
    server.resetHandlers();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('₹44,75,000.00')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows empty state when both trends are empty', async () => {
    server.use(
      http.get(`${API}/dashboard/summary`, () =>
        HttpResponse.json({ ...dashboardSummary, exposure_trend: [], cases_trend: [] }),
      ),
    );
    renderWithProviders({ path: '/' });
    expect(await screen.findAllByText('No trend data yet')).toHaveLength(2); // hero and cases trend
    expect(screen.getByText('₹44,75,000.00')).toBeInTheDocument();
  });
});

describe('format helpers', () => {
  it('compactInr', () => {
    expect(compactInr(4_500_000)).toBe('₹45L');
    expect(compactInr(25_000_000)).toBe('₹2.5Cr');
    expect(compactInr(12_000)).toBe('₹12K');
  });
  it('shortDate', () => {
    expect(shortDate('2026-11-30')).toBe('30 Nov');
  });
});
