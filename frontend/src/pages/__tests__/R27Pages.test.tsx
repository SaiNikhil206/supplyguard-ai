import { act, cleanup, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { ACTION_BAR_SCROLL_PADDING } from '@/features/risk/detail/CaseActionBar';

async function expectNoSeriousViolations() {
  await new Promise((r) => setTimeout(r, 300));
  const results = await axe(document.body, { rules: { 'color-contrast': { enabled: false } } });
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

const realMatchMedia = window.matchMedia;
function mockNarrow(narrow: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: narrow && query.includes('max-width: 767px'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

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

  it('below 768px renders one linked row per case instead of the table', async () => {
    mockNarrow(true);
    renderWithProviders({ path: '/risk' });
    const list = await screen.findByRole('list', { name: 'Risk cases' });
    expect(screen.queryByRole('table', { name: 'Risk cases' })).not.toBeInTheDocument();
    const card = await within(list).findByRole('link', { name: /RC-000045/ });
    expect(card).toHaveAttribute('href', '/risk/RC-000045');
    expect(card.closest('li')).toHaveTextContent('₹');
    await expectNoSeriousViolations();
  });
});

describe('Case detail (#7)', () => {
  beforeEach(async () => {
    await loginAs('manager');
  });

  it('has a sticky action bar, the stage rail and bottom scroll padding', async () => {
    const { unmount } = renderWithProviders({ path: '/risk/RC-000045' });
    const bar = await screen.findByTestId('case-action-bar');
    expect(bar).toHaveClass('sticky', 'bottom-0');
    expect(within(bar).getByRole('link', { name: 'Simulate what-if' })).toHaveAttribute('href', '/what-if');
    expect(within(bar).getByRole('link', { name: /Review/ })).toHaveAttribute(
      'href',
      expect.stringContaining('case=RC-000045'),
    );
    expect(within(screen.getByTestId('compact-stepper')).getByRole('list', { name: 'Case progress' })).toHaveClass('sm:grid-cols-5');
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
