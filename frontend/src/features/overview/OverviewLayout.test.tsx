import { cloneElement, type ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { vi } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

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

/** The grid that holds a card, with its cards. */
function rowOf(title: string) {
  const card = screen.getByRole('heading', { level: 2, name: title }).closest('section')!;
  const row = card.parentElement as HTMLElement;
  return { tokens: row.className.split(/\s+/), cards: Array.from(row.children) as HTMLElement[] };
}

const ready = () => screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });

describe('Executive Overview layout (R-34)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('titles every card with a level-2 heading and a context line', async () => {
    renderWithProviders({ path: '/' });
    await ready();
    for (const t of [
      'Pending approvals',
      'Cases by status',
      'Open cases by severity',
      'Risk cases trend',
      'Top suppliers by exposure',
      'Suppliers by risk level',
      'Latest disruptions',
      'Suppliers by category',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: t })).toBeInTheDocument();
    }
  });

  it('has no orphan card: one grid that pairs up at md and reads 7/5, 4/4/4, 8/4 from xl', async () => {
    renderWithProviders({ path: '/' });
    await ready();
    const grid = rowOf('Cases by status');
    expect(grid.tokens).toEqual(expect.arrayContaining(['md:grid-cols-2', 'xl:grid-cols-12']));
    expect(grid.cards.map((c) => Number(c.className.match(/xl:col-span-(\d+)/)?.[1]))).toEqual([7, 5, 4, 4, 4, 8, 4]);
    // At md: full, pair, pair, full, full.
    expect(grid.cards.map((c) => c.className.includes('md:col-span-2'))).toEqual([true, false, false, false, false, true, true]);
  });

  it('cards are flex columns (body grows) and stretch grids carry no items-start', async () => {
    renderWithProviders({ path: '/' });
    await ready();
    const cards = document.querySelectorAll<HTMLElement>('[data-widget]');
    expect(cards.length).toBeGreaterThanOrEqual(8);
    for (const t of ['Cases by status', 'Risk cases trend', 'Latest disruptions']) expect(rowOf(t).tokens).not.toContain('items-start');
    cards.forEach((c) => {
      expect(c.className).toContain('flex-col');
    });
  });

  it('shows severity and risk-level legends with values and percentages', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });
    expect(screen.getAllByText(/%$/).length).toBeGreaterThan(4);
  });

  it('is axe clean', async () => {
    const { container } = renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });
});
