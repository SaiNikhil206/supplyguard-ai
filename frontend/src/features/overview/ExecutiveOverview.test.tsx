import { trendWindow } from './format';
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
    await within(metrics).findByText('₹23,70,000');
    await within(metrics).findByText('Active shipments');
    for (const l of ['Suppliers', 'Open POs', 'Active shipments', 'Exposure', 'Open risk cases', 'Recovered value']) {
      expect(within(metrics).getAllByText(l).length).toBeGreaterThan(0);
    }
    expect(within(metrics).getByText('₹21,00,000')).toBeInTheDocument();
    expect(within(metrics).getByText('23')).toBeInTheDocument();
    expect(within(metrics).getByRole('link', { name: /^Open risk cases/ })).toHaveAttribute('href', '/risk');
    expect(within(metrics).getByRole('link', { name: /^Suppliers.*12/ })).toHaveAttribute('href', '/suppliers');
    expect(dashboardSummary.open_cases).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: 'Bar chart of new exposure per day' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bar chart of new risk cases per day' })).toBeInTheDocument();
  });

  it('shows the hero values: exposure, delta, open cases, recovery rate and its links', async () => {
    renderWithProviders({ path: '/' });
    const hero = await screen.findByTestId('exposure-hero');
    expect(within(hero).getByText('₹23,70,000')).toBeInTheDocument();
    expect(within(hero).getByText('across 3 open cases')).toBeInTheDocument();
    expect(within(hero).getByText('₹48.8L')).toBeInTheDocument();
    expect(hero).toHaveTextContent('₹48.8L in the last 14 days');
    expect(screen.getByText('6 new in the last 30 days')).toBeInTheDocument();
    expect(screen.queryByText(/since \d/)).not.toBeInTheDocument();
    expect(within(hero).getByText('47%')).toBeInTheDocument();
    expect(within(hero).getByRole('img', { name: 'Bar showing a 47% recovery rate' })).toBeInTheDocument();
    expect(within(hero).getByRole('link', { name: 'Exposure' })).toHaveAttribute('href', '/risk');
    expect(within(hero).getByRole('link', { name: 'View recovered cases' })).toHaveAttribute('href', '/risk?status=RECOVERED');
  });

  it('prints no rupee anywhere in the hero of a USD company', async () => {
    const usd = (amount: string) => ({ amount, currency: 'USD' });
    server.use(
      http.get(`${API}/dashboard/summary`, () =>
        HttpResponse.json({ ...dashboardSummary, exposure: usd('96500.50'), recovered_value: usd('21000.00') }),
      ),
    );
    renderWithProviders({ path: '/' });
    const hero = await screen.findByTestId('exposure-hero');
    await within(hero).findByRole('img', { name: 'Bar chart of new exposure per day' });
    expect(hero).toHaveTextContent('$4.9M in the last 14 days');
    expect(within(hero).getByText(/^New exposure per day: total \$4\.9M .* highest \$2\.1M on 28 Nov\.$/)).toBeInTheDocument();
    expect(hero.textContent).not.toContain('₹');
  });

  it('gives each chart a text alternative with the total and the highest day', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Bar chart of new exposure per day' });
    expect(screen.getByText('New exposure per day: total ₹48.8L in the last 14 days; highest ₹21L on 28 Nov.')).toBeInTheDocument();
    expect(screen.getByText('New risk cases per day: total 6 in the last 14 days; highest 1 on 20 Nov.')).toBeInTheDocument();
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
    expect(await screen.findByText('₹23,70,000')).toBeInTheDocument();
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
    expect(screen.getByText('₹23,70,000')).toBeInTheDocument();
  });
});

/** The two shapes the trends must handle: the mock's 30 days, and a live demo's single busy day. */
describe('trend shapes', () => {
  const flat = (last: number) => dashboardSummary.cases_trend.map((p, i) => ({ date: p.date, value: i === 29 ? last : 0 }));
  const serve = (cases: number, exposure: number) =>
    server.use(http.get(`${API}/dashboard/summary`, () => HttpResponse.json({ ...dashboardSummary, cases_trend: flat(cases), exposure_trend: flat(exposure) })));

  beforeEach(async () => {
    await loginAs('admin');
  });

  it('draws one busy day after 29 empty ones', async () => {
    serve(3, 1_250_000);
    renderWithProviders({ path: '/' });
    expect(await screen.findByText('New exposure per day: total ₹12.5L in the last 7 days; highest ₹12.5L on 2 Dec.')).toBeInTheDocument();
    expect(screen.getByText('New risk cases per day: total 3 in the last 7 days; highest 3 on 2 Dec.')).toBeInTheDocument();
    expect(screen.getByText('3 new in the last 30 days')).toBeInTheDocument();
  });

  it('says so in words when every day is zero', async () => {
    serve(0, 0);
    renderWithProviders({ path: '/' });
    expect(await screen.findByText('No new cases in the last 30 days')).toBeInTheDocument();
    expect(screen.getByText('No new exposure in the last 30 days')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /per day/ })).not.toBeInTheDocument();
  });
});

describe('trendWindow', () => {
  const series = (length: number, ...daysAgo: number[]) =>
    Array.from({ length }, (_, i) => ({ date: `d${i}`, value: daysAgo.includes(length - 1 - i) ? 1 : 0 }));

  it.each([
    ['only today', series(30, 0), 7],
    ['a value 6 days ago', series(30, 6), 7],
    ['a value 7 days ago', series(30, 7), 14],
    ['a value 12 days ago', series(30, 12, 0), 14],
    ['a value 20 days ago', series(30, 20), 30],
    ['no value at all', series(30), 30],
    ['three points', series(3, 0), 3],
  ])('%s', (_name, points, length) => {
    const shown = trendWindow(points);
    expect(shown).toHaveLength(length);
    expect(shown).toEqual(points.slice(-length));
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
