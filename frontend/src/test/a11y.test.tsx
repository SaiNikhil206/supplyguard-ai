import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

async function shell(path: string) {
  const utils = renderWithProviders({ path });
  await screen.findByRole('navigation', { name: 'Main' });
  return utils;
}

describe('keyboard accessibility (R-20)', () => {
  beforeEach(async () => {
    localStorage.setItem('sg.sidebar.collapsed', '0');
    await loginAs('admin');
  });

  it('tab order starts: skip link -> nav -> header controls -> main', async () => {
    const user = userEvent.setup();
    await shell('/');
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    await user.tab();
    expect(skip).toHaveFocus();

    const nav = screen.getByRole('navigation', { name: 'Main' });
    await user.tab();
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveFocus();

    const order = [skip, nav, screen.getByRole('button', { name: /Switch to (dark|light) mode/ }), screen.getByRole('button', { name: /user menu$/ }), screen.getByRole('main')];
    const pos = (el: HTMLElement) => order.findIndex((o) => o === el || o.contains(el));
    // Walk focus forward until it leaves the header; each stop must be at or after the previous region.
    let last = 0;
    for (let i = 0; i < 60 && last < 4; i++) {
      await user.tab();
      const p = pos(document.activeElement as HTMLElement);
      if (p >= 0) {
        expect(p).toBeGreaterThanOrEqual(last);
        last = p;
      }
    }
    expect(last).toBe(4); // reached main content, never going backwards
    for (const el of document.querySelectorAll('[tabindex]')) expect(Number(el.getAttribute('tabindex'))).toBeLessThanOrEqual(0);
  });

  it('skip link moves focus to main', async () => {
    const user = userEvent.setup();
    await shell('/');
    await user.click(screen.getByRole('link', { name: 'Skip to main content' }));
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('route change moves focus to main, announces the page and sets the title', async () => {
    const user = userEvent.setup();
    await shell('/');
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Suppliers' }));
    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus());
    expect(screen.getByTestId('route-announcer')).toHaveTextContent('Suppliers page');
    expect(document.title).toBe('Suppliers - SupplyGuard AI by EasyStepIn');
  });

  it('active nav item has aria-current=page', async () => {
    await shell('/risk');
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Risk Command Center' })).toHaveAttribute('aria-current', 'page');
  });

  it('user menu opens with Enter and closes with Escape, returning focus', async () => {
    const user = userEvent.setup();
    await shell('/');
    const trigger = screen.getByRole('button', { name: /user menu$/ });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('menu')).toBeInTheDocument();
    const items = within(screen.getByRole('menu')).getAllByRole('menuitem');
    await waitFor(() => expect(items[0]).toHaveFocus());
    await user.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('dialog traps focus, closes on Escape and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    await shell('/risk');
    const trigger = await screen.findByRole('button', { name: /Simulate Supplier Disruption/ });
    trigger.focus();
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog');
    for (let i = 0; i < 25; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
  });

  it('scenario radio group switches with arrow keys', async () => {
    const user = userEvent.setup();
    await shell('/risk');
    await user.click(await screen.findByRole('button', { name: /Simulate Supplier Disruption/ }));
    const radios = within(await screen.findByRole('dialog')).getAllByRole('radio');
    expect(radios.length).toBeGreaterThan(1);
    radios[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(radios[1]).toBeChecked();
  });

  it('lifecycle tabs switch with arrow keys', async () => {
    const user = userEvent.setup();
    const { router } = await shell('/lifecycle');
    const pipeline = await screen.findByRole('tab', { name: 'Pipeline' });
    pipeline.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Documents' })).toHaveFocus();
    await waitFor(() => expect(router.state.location.search).toBe('?tab=documents'));
    expect(screen.getByRole('tab', { name: 'Documents' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('axe: no serious violations', () => {
  beforeEach(async () => {
    localStorage.setItem('sg.sidebar.collapsed', '0');
    await loginAs('admin');
  });

  it.each([
    ['Overview', '/', /Overview/],
    ['Risk', '/risk', /Risk/],
    ['Lifecycle', '/lifecycle', /Lifecycle/],
    ['AI Usage', '/admin/ai-usage', /AI Usage/],
  ])('%s', async (_n, path, heading) => {
    const { container } = await shell(path);
    await screen.findByRole('heading', { level: 1, name: heading });
    // Let the page's own data settle so loaded markup is audited, not just skeletons.
    await new Promise((r) => setTimeout(r, 300));
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });
});
