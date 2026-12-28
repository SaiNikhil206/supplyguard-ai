import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { suppliers } from '@/mocks/fixtures';
import type { Supplier } from '@/api/types';

const rowsOf = () => within(screen.getByRole('table', { name: 'Suppliers' })).getAllByRole('row').slice(1);
const query = (r: { router: { state: { location: { search: string } } } }) =>
  new URLSearchParams(r.router.state.location.search);
const PUNE = 'Pune Forge & Motors';

describe('SupplierIntelligence list', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders fixture rows sorted by risk with detail links', async () => {
    renderWithProviders({ path: '/suppliers' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Supplier Intelligence' })).toBeInTheDocument();
    await screen.findByRole('link', { name: PUNE });
    expect(screen.getByText('12 suppliers')).toBeInTheDocument();
    const rows = rowsOf();
    expect(rows).toHaveLength(10);
    expect(within(rows[0]).getByRole('link')).toHaveTextContent(PUNE);
    expect(screen.getByRole('link', { name: PUNE })).toHaveAttribute('href', '/suppliers/SUP-1008');
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  });

  it('risk filter narrows rows, resets page and updates the URL', async () => {
    const r = renderWithProviders({ path: '/suppliers?page=2' });
    await screen.findByText('Page 2 of 2');
    await userEvent.selectOptions(screen.getByLabelText('Risk level'), 'HIGH');
    await waitFor(() => expect(rowsOf()).toHaveLength(2));
    expect(query(r).get('risk_level')).toBe('HIGH');
    expect(query(r).has('page')).toBe(false);
    expect(screen.getByText('2 suppliers')).toBeInTheDocument();
  });

  it('debounces search and narrows results', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const r = renderWithProviders({ path: '/suppliers' });
      await screen.findByRole('link', { name: PUNE });
      await user.type(screen.getByLabelText('Search'), 'pune');
      expect(query(r).has('search')).toBe(false);
      await act(async () => {
        vi.advanceTimersByTime(300);
      });
      await waitFor(() => expect(rowsOf()).toHaveLength(1));
      expect(query(r).get('search')).toBe('pune');
    } finally {
      vi.useRealTimers();
    }
  });

  it('clamps an out-of-range page to the last page', async () => {
    let errorShown = false;
    const watch = new MutationObserver(() => {
      if (document.querySelector('[role="alert"]')) errorShown = true;
    });
    watch.observe(document.body, { childList: true, subtree: true });
    const r = renderWithProviders({ path: '/suppliers?page=9' });
    await screen.findByText('Page 2 of 2');
    watch.disconnect();
    expect(errorShown).toBe(false); // the 404 never flashes an error screen
    expect(query(r).get('page')).toBe('2');
    await waitFor(() => expect(rowsOf()).toHaveLength(2));
  });

  it('shows empty state for no match and Clear restores list', async () => {
    const r = renderWithProviders({ path: '/suppliers' });
    await screen.findByRole('link', { name: PUNE });
    await userEvent.type(screen.getByLabelText('Search'), 'zzz');
    expect(await screen.findByText('No suppliers match these filters')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByRole('link', { name: PUNE })).toBeInTheDocument();
    expect(query(r).has('search')).toBe(false);
    expect(screen.getByLabelText('Search')).toHaveValue('');
  });

  it('shows error state and retries', async () => {
    let fail = true;
    server.use(
      http.get('*/suppliers', () =>
        fail
          ? HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom', details: {} } }, { status: 500 })
          : HttpResponse.json({ count: suppliers.length, next: null, previous: null, results: suppliers }),
      ),
    );
    renderWithProviders({ path: '/suppliers' });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    fail = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('link', { name: PUNE })).toBeInTheDocument();
  });

  it('paginates with Prev/Next and page_size', async () => {
    const r = renderWithProviders({ path: '/suppliers?page_size=5' });
    await screen.findByText('Page 1 of 3');
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 2 of 3');
    expect(query(r).get('page')).toBe('2');
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Page 3 of 3');
    await waitFor(() => expect(rowsOf()).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Prev' }));
    await screen.findByText('Page 2 of 3');
  });
});

// The shape the real backend sends: ISO country code, long names, no risk_score on most rows.
const real = (n: number, extra: Partial<Supplier> = {}): Supplier => ({
  id: `SUP-${2000 + n}`,
  name: `Meridian Electronics Pvt Ltd ${n}`,
  country: 'IN',
  category: 'Electronics',
  status: 'ACTIVE',
  risk_level: 'LOW',
  open_po_count: 1,
  on_time_delivery_pct: 93,
  ...extra,
});
const answer = (results: Supplier[]) =>
  server.use(
    http.get('*/suppliers', () => HttpResponse.json({ count: results.length, next: null, previous: null, results })),
  );
const rowFor = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!;

describe('SupplierIntelligence with real data shapes', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('shows only the level for a supplier without a score', async () => {
    answer([real(1), real(2, { risk_score: null }), real(3, { risk_score: 82, risk_level: 'HIGH' })]);
    renderWithProviders({ path: '/suppliers' });
    for (const n of [1, 2]) {
      const row = await rowFor(`Meridian Electronics Pvt Ltd ${n}`);
      expect(within(row).getByText('Low')).toBeInTheDocument();
      expect(within(row).queryByText('—')).not.toBeInTheDocument();
      expect(row.querySelector('[style^="width"]')).toBeNull(); // no score bar
    }
    const scored = await rowFor('Meridian Electronics Pvt Ltd 3');
    expect(within(scored).getByText('82')).toBeInTheDocument();
  });

  it('writes the country as a word and the status only when not active', async () => {
    answer([real(1), real(2, { status: 'ON_HOLD', country: 'Atlantis', single_source: true, risk_rising: true })]);
    renderWithProviders({ path: '/suppliers' });
    const active = await rowFor('Meridian Electronics Pvt Ltd 1');
    expect(within(active).getAllByText(/India/).length).toBeGreaterThan(0);
    expect(within(active).queryByText('Active')).not.toBeInTheDocument();
    const held = await rowFor('Meridian Electronics Pvt Ltd 2');
    expect(within(held).getByText('On hold')).toBeInTheDocument();
    expect(within(held).getAllByText(/Atlantis/).length).toBeGreaterThan(0);
    expect(within(held).getByText('Single source')).toBeInTheDocument();
    expect(within(held).getByText('Risk rising')).toBeInTheDocument();
  });

  it('keeps a 60-character name whole, with one quiet line under a single result', async () => {
    const name = 'Sri Venkateswara Precision Components and Castings Pvt Ltd X';
    expect(name).toHaveLength(60);
    answer([real(1, { name })]);
    renderWithProviders({ path: '/suppliers' });
    expect(await screen.findByRole('link', { name })).toHaveAttribute('href', '/suppliers/SUP-2001');
    expect(screen.getByTitle(name)).toBeInTheDocument();
    expect(screen.getByText('1 supplier')).toBeInTheDocument();
    expect(screen.getByText('More suppliers appear here as they are added in your ERP.')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
  });

  it('says so when there are no suppliers at all', async () => {
    answer([]);
    renderWithProviders({ path: '/suppliers' });
    expect(await screen.findByText('No suppliers yet')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('"Clear filters" resets every filter and returns focus to the search', async () => {
    const r = renderWithProviders({ path: '/suppliers?search=zzz&status=ON_HOLD&risk_level=HIGH' });
    await screen.findByText('No suppliers match these filters');
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await screen.findByRole('link', { name: PUNE })).toBeInTheDocument();
    expect(query(r).toString()).toBe('');
    expect(screen.getByLabelText('Search')).toHaveFocus();
  });

  it('keeps the filter row above an error', async () => {
    server.use(
      http.get('*/suppliers', () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom', details: {} } }, { status: 500 }),
      ),
    );
    renderWithProviders({ path: '/suppliers' });
    const alert = await screen.findByRole('alert');
    const filters = screen.getByRole('search', { name: 'Supplier filters' });
    expect(filters.parentElement).toContainElement(alert);
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('lists suppliers without a table on a phone', async () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ ...original(q), matches: q === '(max-width: 767px)' })) as typeof original;
    try {
      answer([real(1, { open_po_count: 1 })]);
      renderWithProviders({ path: '/suppliers' });
      const link = await screen.findByRole('link', { name: 'Meridian Electronics Pvt Ltd 1' });
      const list = screen.getByRole('list', { name: 'Suppliers' });
      expect(list).toContainElement(link);
      expect(within(list).getByText('1 open PO')).toBeInTheDocument();
      expect(within(list).getByText('93% on time')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    } finally {
      window.matchMedia = original;
    }
  });
});
