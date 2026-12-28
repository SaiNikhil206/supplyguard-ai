import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Dialog, DialogContent, DialogDescription, DialogTitle, Table, TBody, TD, TR } from '@/components/ui';
import { buttonVariants } from '@/components/ui/Button';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

describe('WCAG 2.2 AA delta (R-27)', () => {
  it('2.5.8: shared button sizes are at least 24px, on touch 44px', () => {
    for (const size of ['sm', 'md', 'lg', 'icon'] as const) {
      const cls = buttonVariants({ size });
      expect(cls).toMatch(/(?<![\w:-])h-(8|9|10|11)(?![\w-])/); // the base height, not the touch one
      expect(cls).toMatch(/coarse:h-11/);
    }
  });

  it('2.5.8: dialog close target is at least 24px', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>T</DialogTitle>
          <DialogDescription>D</DialogDescription>
        </DialogContent>
      </Dialog>,
    );
    const close = screen.getByRole('button', { name: 'Close' });
    expect(close.className).toMatch(/\bh-8\b/);
    expect(close.className).toMatch(/\bw-8\b/);
  });

  it('2.4.11: html has scroll-padding-top covering the sticky header', () => {
    const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8');
    const m = css.match(/scroll-padding-top:\s*([\d.]+)rem/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(4); // header is h-16 = 4rem
  });

  it('3.3.8: login has autocomplete hints and accepts pasted values', async () => {
    renderWithProviders({ path: '/login' });
    const user = userEvent.setup();
    const username = await screen.findByLabelText('Username');
    const password = screen.getByLabelText('Password');
    expect(username).toHaveAttribute('autocomplete', 'username');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(username);
    await user.paste('admin');
    await user.click(password);
    await user.paste('demo123');
    expect(username).toHaveValue('admin');
    expect(password).toHaveValue('demo123');
  });

  it('2.1.1: table scroll region is keyboard reachable only when it overflows', async () => {
    const proto = HTMLElement.prototype;
    const sw = Object.getOwnPropertyDescriptor(proto, 'scrollWidth');
    const cw = Object.getOwnPropertyDescriptor(proto, 'clientWidth');
    const tbl = (
      <Table aria-label="Things">
        <TBody>
          <TR>
            <TD>x</TD>
          </TR>
        </TBody>
      </Table>
    );
    const fits = render(tbl);
    expect(fits.container.querySelector('[role="region"]')).toBeNull();
    fits.unmount();

    Object.defineProperty(proto, 'scrollWidth', { configurable: true, get: () => 900 });
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 300 });
    try {
      render(tbl);
      const region = await screen.findByRole('region', { name: 'Things (scrollable)' });
      expect(region).toHaveAttribute('tabindex', '0');
    } finally {
      if (sw) Object.defineProperty(proto, 'scrollWidth', sw);
      else delete (proto as unknown as Record<string, unknown>).scrollWidth;
      if (cw) Object.defineProperty(proto, 'clientWidth', cw);
      else delete (proto as unknown as Record<string, unknown>).clientWidth;
    }
  });

  it('2.5.7: What-if duration slider has a number-input alternative', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/what-if' });
    const num = await screen.findByLabelText('Duration in days');
    fireEvent.change(num, { target: { value: '12' } });
    await waitFor(() => expect(screen.getByTestId('duration-bubble')).toHaveTextContent('12 days'));
  });

  it('supplier rows are real links (no onClick on the row)', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/suppliers' });
    const link = await screen.findByRole('link', { name: 'Pune Forge & Motors' });
    expect(link).toHaveAttribute('href', '/suppliers/SUP-1008');
    const row = link.closest('tr')!;
    expect(row.getAttribute('onclick')).toBeNull();
    expect(within(row).queryAllByRole('button')).toHaveLength(0);
  });
});
