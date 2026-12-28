import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { axe } from 'vitest-axe';
import real from '@/api/__fixtures__/real-impact-chain.json';
import { server } from '@/mocks/server';
import { riskCaseDetail45 } from '@/mocks/fixtures';
import { buildImpactChain } from '@/mocks/handlers/impactChain';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

const URL = '*/api/v1/risk-cases/:id/impact-chain';

async function openCard() {
  const { router } = renderWithProviders({ path: '/risk/RC-000045' });
  const region = await screen.findByRole('region', { name: 'Impact chain' });
  const tree = await within(region).findByRole('tree', { name: 'Impact chain' });
  return { region, tree, router };
}

describe('Impact chain card (R-23)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders the tree with levels, exposure, total and a hidden text summary', async () => {
    const { region, tree } = await openCard();
    expect(within(tree).getAllByRole('treeitem')[0]).toHaveAttribute('aria-level', '1');
    expect(within(tree).getByRole('treeitem', { name: /^Supplier\s*Pune Forge/ })).toBeInTheDocument();
    for (const po of ['PO-1001', 'PO-1002', 'PO-1003']) expect(within(tree).getByText(po)).toBeInTheDocument();
    expect(within(region).getByTestId('chain-total')).toHaveTextContent(/^₹12,50,000$/);
    expect(within(region).queryByTestId('chain-gap')).not.toBeInTheDocument();
    const summary = document.getElementById(tree.getAttribute('aria-describedby') as string) as HTMLElement;
    expect(summary).toHaveClass('sr-only');
    expect(summary).toHaveTextContent(/Impact chain for RC-000045\. Total exposure ₹12,50,000/);
    expect(summary).toHaveTextContent(/Customer orders: not in ERP data/);
  });

  it('links the supplier to its page; PO ids are plain text', async () => {
    const { tree } = await openCard();
    const link = within(tree).getByRole('link', { name: /Pune Forge/ });
    expect(link).toHaveAttribute('href', '/suppliers/SUP-1008');
    expect(within(tree).queryByRole('link', { name: 'PO-1001' })).not.toBeInTheDocument();
  });

  it('shows "Not in ERP data" for customer orders', async () => {
    const { tree } = await openCard();
    const item = within(tree).getByRole('treeitem', { name: /Customer orders/ });
    expect(item).toHaveTextContent('Not in ERP data');
    expect(item).toHaveTextContent('no customer-order data in the ERP model');
  });

  it('expands and collapses with the keyboard (arrows, Enter, Space, Home, End)', async () => {
    const user = userEvent.setup();
    const { tree } = await openCard();
    const items = () => within(tree).getAllByRole('treeitem');
    const poItem = () => within(tree).getByRole('treeitem', { name: /PO-1001/ });

    items()[0].focus();
    await user.keyboard('{ArrowDown}'); // supplier
    await waitFor(() => expect(items()[1]).toHaveFocus());
    await user.keyboard('{ArrowDown}'); // PO-1001
    await waitFor(() => expect(poItem()).toHaveFocus());
    expect(poItem()).toHaveAttribute('aria-expanded', 'false');
    expect(within(poItem()).queryByRole('group')).not.toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(poItem()).toHaveAttribute('aria-expanded', 'true');
    expect(within(poItem()).getByRole('group')).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(poItem()).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard('{Enter}');
    expect(poItem()).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard(' ');
    expect(poItem()).toHaveAttribute('aria-expanded', 'false');

    await user.keyboard('{End}');
    await waitFor(() => expect(items()[items().length - 1]).toHaveFocus());
    await user.keyboard('{Home}');
    await waitFor(() => expect(items()[0]).toHaveFocus());
  });

  it('keeps a single tab stop in the tree (roving tabindex)', async () => {
    const { tree } = await openCard();
    const stops = within(tree)
      .getAllByRole('treeitem')
      .filter((el) => el.getAttribute('tabindex') === '0');
    expect(stops).toHaveLength(1);
    // the supplier link is not a second tab stop, even when its row is the active one
    const supplier = within(tree).getByRole('treeitem', { name: /^Supplier\s*(Orion|Pune Forge)/ });
    supplier.focus();
    const tabbable = tree.querySelectorAll('[tabindex="0"], a:not([tabindex="-1"])');
    expect(tabbable).toHaveLength(1);
    expect(within(supplier).getByRole('link', { name: /Orion|Pune Forge/ })).toHaveAttribute('tabindex', '-1');
  });

  it('Enter on the supplier row follows its link', async () => {
    const user = userEvent.setup();
    const { tree, router } = await openCard();
    const supplier = within(tree).getByRole('treeitem', { name: /^Supplier\s*Pune Forge/ });
    supplier.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toBe('/suppliers/SUP-1008'));
  });

  it('treeitems carry scroll-margin so the sticky header cannot hide a focused row', async () => {
    // jsdom has no layout, so assert the class (scroll-mt-20 = 5rem > 4rem sticky header). Rendered scroll behaviour is a
    // manual check under WCAG 2.4.11 Focus Not Obscured (Minimum).
    const { tree } = await openCard();
    for (const item of within(tree).getAllByRole('treeitem')) expect(item.className).toMatch(/scroll-mt-/);
  });

  it('shows a gap note when PO nodes do not sum to the case exposure', async () => {
    server.use(
      http.get(URL, () => {
        const chain = buildImpactChain(riskCaseDetail45);
        const total = { amount: '1500000.00', currency: 'INR' };
        return HttpResponse.json({
          ...chain,
          total_exposure: total,
          exposure_check: { matches: false, node_sum: chain.exposure_check.node_sum, gap: { amount: '250000.00', currency: 'INR' } },
        });
      }),
    );
    const { region } = await openCard();
    const gap = within(region).getByTestId('chain-gap');
    expect(gap).toHaveTextContent('₹2,50,000');
    expect(gap).toHaveTextContent(/less than the case exposure/);
  });

  it('shows an empty state when there are no purchase orders', async () => {
    server.use(
      http.get(URL, () => {
        const c = buildImpactChain(riskCaseDetail45);
        return HttpResponse.json({ ...c, levels: c.levels.map((l) => ({ ...l, nodes: [] })) });
      }),
    );
    renderWithProviders({ path: '/risk/RC-000045' });
    const region = await screen.findByRole('region', { name: 'Impact chain' });
    expect(await within(region).findByText(/No affected purchase orders/)).toBeInTheDocument();
    expect(within(region).queryByRole('tree')).not.toBeInTheDocument();
  });

  it('shows an error state with retry', async () => {
    let calls = 0;
    server.use(
      http.get(URL, () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { error: { code: 'INTERNAL', message: 'boom', details: {}, correlation_id: 'cid-1' } },
            { status: 500 },
          );
        }
        return HttpResponse.json(buildImpactChain(riskCaseDetail45));
      }),
    );
    const user = userEvent.setup();
    renderWithProviders({ path: '/risk/RC-000045' });
    const region = await screen.findByRole('region', { name: 'Impact chain' });
    await within(region).findByText('Could not load the impact chain', undefined, { timeout: 5000 });
    await user.click(within(region).getByRole('button', { name: /Retry/ }));
    expect(await within(region).findByRole('tree')).toBeInTheDocument();
  });

  it('case detail page has no serious axe violations', async () => {
    const { container } = renderWithProviders({ path: '/risk/RC-000045' });
    await screen.findByRole('tree', { name: 'Impact chain' });
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
  });

  it('renders the card from the REAL backend response (realContract)', async () => {
    server.use(http.get(URL, () => HttpResponse.json(real)));
    const { region, tree } = await openCard();
    for (const po of ['PO-1167', 'PO-1274']) expect(within(tree).getByText(po)).toBeInTheDocument();
    expect(within(tree).getByRole('link', { name: /Orion Forgings/ })).toHaveAttribute('href', '/suppliers/SUP-1002');
    expect(within(region).getByTestId('chain-total')).toHaveTextContent(/^₹33,58,568\.50$/);
    expect(within(region).queryByTestId('chain-gap')).not.toBeInTheDocument();
    expect(within(tree).getByRole('treeitem', { name: /Customer orders/ })).toHaveTextContent('Not in ERP data');
    // unknown location exposure is stated, with the server's reason
    const summary = document.getElementById(tree.getAttribute('aria-describedby') as string) as HTMLElement;
    expect(summary).toHaveTextContent(/2 purchase orders, 3 items, 3 locations/);
  });
});
