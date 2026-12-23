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

/** Tailwind class tokens of the card grid inside a titled section. */
function gridOf(title: string) {
  const heading = screen.getByRole('heading', { level: 2, name: title });
  const grid = heading.closest('section')!.querySelector(':scope > div.grid') as HTMLElement;
  return { grid, tokens: grid.className.split(/\s+/), cards: Array.from(grid.children) as HTMLElement[] };
}

describe('Executive Overview layout (R-30)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('groups charts into titled sections with context lines', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });
    for (const t of ['Risk posture', 'Recovery and exposure', 'Network and activity']) {
      expect(screen.getByRole('heading', { level: 2, name: t })).toBeInTheDocument();
    }
  });

  it('has no orphan last card: card count divides evenly into every breakpoint column count', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });

    // Risk posture: 4 cards -> 2 cols (md) and 4 cols (2xl).
    const posture = gridOf('Risk posture');
    expect(posture.cards).toHaveLength(4);
    expect(posture.tokens).toEqual(expect.arrayContaining(['md:grid-cols-2', '2xl:grid-cols-4']));

    // Recovery and exposure: trend spans 2 of 4 columns, plus two single cards = full row.
    const exposure = gridOf('Recovery and exposure');
    expect(exposure.tokens).toEqual(expect.arrayContaining(['md:grid-cols-2', 'lg:grid-cols-4']));
    expect(exposure.cards).toHaveLength(3);
    expect(exposure.cards[0].className).toContain('md:col-span-2');

    // Network and activity: 3 cards; first spans 2 at md so the 2-col row is 2 + 1 + 1 (no orphan),
    // and spans 1 at xl where the grid is 3 columns.
    const network = gridOf('Network and activity');
    expect(network.cards).toHaveLength(3);
    expect(network.tokens).toEqual(expect.arrayContaining(['md:grid-cols-2', 'xl:grid-cols-3']));
    expect(network.cards[0].className).toContain('md:col-span-2');
    expect(network.cards[0].className).toContain('xl:col-span-1');
  });

  it('cards are flex columns (body grows) and stretch grids carry no items-start', async () => {
    renderWithProviders({ path: '/' });
    await screen.findByRole('img', { name: 'Donut chart of open risk cases by severity' });
    const cards = document.querySelectorAll<HTMLElement>('[data-widget]');
    expect(cards.length).toBeGreaterThanOrEqual(8);
    for (const t of ['Risk posture', 'Recovery and exposure']) expect(gridOf(t).tokens).not.toContain('items-start');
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
