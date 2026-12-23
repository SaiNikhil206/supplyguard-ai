import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { MIN_DELTA_BASE, deltaLabel, trendDelta } from '@/features/overview/format';
import { ACTION_BAR_SCROLL_PADDING } from '@/features/risk/detail/CaseActionBar';

async function expectNoSeriousViolations() {
  await new Promise((r) => setTimeout(r, 300));
  const results = await axe(document.body, { rules: { 'color-contrast': { enabled: false } } });
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

const series = (...v: number[]) => v.map((value, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, value }));

const realMatchMedia = window.matchMedia;
function mockNarrow(narrow: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: narrow && query.includes('max-width: 639px'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

describe('KPI delta suppression (#5)', () => {
  it('shows the absolute change, not +300%, when the base is below the minimum', () => {
    expect(MIN_DELTA_BASE).toBe(5);
    const d = trendDelta(series(1, 2, 4));
    expect(d).toEqual({ kind: 'abs', up: true, amount: 3 });
    expect(deltaLabel(d!)).toBe('+3');
    expect(deltaLabel(trendDelta(series(4, 2))!)).toBe('-2');
  });
  it('hides an unchanged tiny base and keeps percent for a real base', () => {
    expect(trendDelta(series(2, 3, 2))).toBeUndefined();
    expect(trendDelta(series(0, 0))).toBeUndefined();
    expect(deltaLabel(trendDelta(series(100, 150))!)).toBe('50%');
  });
});

describe('Approvals auto-select (#1)', () => {
  beforeEach(async () => {
    await loginAs('manager');
  });

  it('writes the first waiting case into the URL', async () => {
    const { router } = renderWithProviders({ path: '/approvals' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Approval Center' })).toBeInTheDocument();
    await vi.waitFor(() => expect(router.state.location.search).toBe('?case=RC-000045'));
  });

  it('keeps an explicit ?case', async () => {
    const { router } = renderWithProviders({ path: '/approvals?case=RC-000041' });
    await screen.findByRole('list', { name: 'Pending approvals' });
    expect(router.state.location.search).toBe('?case=RC-000041');
  });
});

describe('Risk Command Center (#3)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });
  afterEach(() => {
    cleanup();
    window.matchMedia = realMatchMedia;
  });

  it('desktop rows are real links covering the row', async () => {
    mockNarrow(false);
    renderWithProviders({ path: '/risk' });
    const table = await screen.findByRole('table', { name: 'Risk cases' });
    const link = await within(table).findByRole('link', { name: 'RC-000045' });
    expect(link).toHaveAttribute('href', '/risk/RC-000045');
    expect(link.closest('tr')).toHaveClass('relative');
    expect(link.className).toContain('after:absolute');
  });

  it('below 640px renders one link card per case instead of the table', async () => {
    mockNarrow(true);
    renderWithProviders({ path: '/risk' });
    const list = await screen.findByRole('list', { name: 'Risk cases' });
    expect(screen.queryByRole('table', { name: 'Risk cases' })).not.toBeInTheDocument();
    const card = await within(list).findByRole('link', { name: /RC-000045/ });
    expect(card).toHaveAttribute('href', '/risk/RC-000045');
    expect(card).toHaveTextContent('₹');
    await expectNoSeriousViolations();
  });
});

describe('Case detail (#7)', () => {
  beforeEach(async () => {
    await loginAs('manager');
  });

  it('has a sticky action bar, a compact stepper and bottom scroll padding', async () => {
    const { unmount } = renderWithProviders({ path: '/risk/RC-000045' });
    const bar = await screen.findByTestId('case-action-bar');
    expect(bar).toHaveClass('sticky', 'bottom-0');
    expect(within(bar).getByRole('link', { name: 'Simulate what-if' })).toHaveAttribute('href', '/what-if');
    expect(within(bar).getByRole('link', { name: /Review/ })).toHaveAttribute(
      'href',
      expect.stringContaining('case=RC-000045'),
    );
    expect(screen.getByTestId('compact-stepper')).toHaveClass('sm:hidden');
    expect(document.documentElement.style.scrollPaddingBottom).toBe(ACTION_BAR_SCROLL_PADDING);
    await expectNoSeriousViolations();
    act(() => unmount());
    expect(document.documentElement.style.scrollPaddingBottom).toBe('');
  });
});

describe('axe on Overview and Approvals', () => {
  it('has no violations', async () => {
    await loginAs('manager');
    const a = renderWithProviders({ path: '/' });
    await screen.findByRole('region', { name: 'Key metrics' });
    await vi.waitFor(() => expect(screen.getAllByRole('link', { name: 'Exposure' }).length).toBeGreaterThan(0));
    await expectNoSeriousViolations();
    a.unmount();
    renderWithProviders({ path: '/approvals' });
    await screen.findByRole('list', { name: 'Pending approvals' });
    await expectNoSeriousViolations();
  });
});
