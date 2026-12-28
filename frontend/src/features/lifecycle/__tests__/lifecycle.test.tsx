import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { resetLifecycleMock } from '@/mocks/handlers/lifecycle';
import { LifecyclePage } from '../LifecyclePage';
import { canManageOffboarding, checklistProgress, groupByStage, sortDocumentsByUrgency } from '../logic';
import type { LifecycleSupplier, SupplierDocument } from '../types';

const routes = [{ path: '/lifecycle', element: <LifecyclePage /> }];
const sup = (id: string, stage: LifecycleSupplier['stage'], days: number): LifecycleSupplier => ({
  id,
  name: id,
  category: 'X',
  country: 'IN',
  stage,
  days_in_stage: days,
  owner: 'o',
  score: null,
});
const doc = (id: string, status: SupplierDocument['status'], expires_on: string | null): SupplierDocument => ({
  id,
  supplier_id: 's',
  supplier_name: id,
  type: 'NDA',
  status,
  expires_on,
});

describe('lifecycle logic', () => {
  it('groups suppliers by stage with every stage present, longest in stage first', () => {
    const g = groupByStage([sup('a', 'ONBOARDING', 3), sup('b', 'ONBOARDING', 9), sup('c', 'ACTIVE', 1)]);
    expect(g.ONBOARDING.map((s) => s.id)).toEqual(['b', 'a']);
    expect(g.ACTIVE).toHaveLength(1);
    expect(g.PROSPECT).toEqual([]);
    expect(Object.keys(g)).toHaveLength(7);
  });

  it('sorts documents by urgency: expired, missing, expiring, valid', () => {
    const sorted = sortDocumentsByUrgency([
      doc('valid', 'VALID', '2027-01-01'),
      doc('exp2', 'EXPIRING', '2026-12-20'),
      doc('missing', 'MISSING', null),
      doc('exp1', 'EXPIRING', '2026-12-05'),
      doc('expired', 'EXPIRED', '2026-11-01'),
    ]);
    expect(sorted.map((d) => d.id)).toEqual(['expired', 'missing', 'exp1', 'exp2', 'valid']);
  });

  it('computes checklist progress and role gating', () => {
    const p = checklistProgress({
      checklist: [
        { key: 'OPEN_POS_CLOSED', label: 'a', done: true },
        { key: 'FINAL_PAYMENT', label: 'b', done: false },
      ],
    });
    expect(p).toEqual({ done: 1, total: 2, pct: 50 });
    expect(canManageOffboarding('ADMIN')).toBe(true);
    expect(canManageOffboarding('PROCUREMENT_MANAGER')).toBe(true);
    expect(canManageOffboarding('VIEWER')).toBe(false);
    expect(canManageOffboarding(undefined)).toBe(false);
  });
});

describe('Lifecycle page', () => {
  beforeEach(() => resetLifecycleMock());

  it('shows the pipeline columns with counts and KPIs', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle', routes });
    expect(await screen.findByRole('heading', { level: 1, name: 'Supplier Lifecycle' })).toBeInTheDocument();
    expect(await screen.findByTestId('count-ONBOARDING')).toHaveTextContent('2');
    expect(screen.getByTestId('count-OFFBOARDED')).toHaveTextContent('1');
    expect(screen.getByText('Ho Chi Minh Plastics')).toBeInTheDocument();
  });

  it('lists documents most urgent first and filters by status', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle?tab=documents', routes });
    const rows = await screen.findAllByTestId('doc-row');
    expect(within(rows[0]).getByText('Expired')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Document status'), 'EXPIRING');
    const filtered = screen.getAllByTestId('doc-row');
    filtered.forEach((r) => expect(within(r).getByText('Expiring')).toBeInTheDocument());
  });

  it('shows a scorecard with KPI tiles for the picked supplier', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle?tab=scorecard', routes });
    expect(await screen.findByText('On-time delivery')).toBeInTheDocument();
    expect(await screen.findByLabelText(/Overall grade/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Line chart/ })).toBeInTheDocument();
  });

  it('lets a procurement manager tick a checklist item and start an offboarding', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/lifecycle?tab=offboarding', routes });
    const cards = await screen.findAllByTestId('offboarding');
    const lagos = cards.find((c) => within(c).queryByText('Lagos Logistics Co'))!;
    expect(within(lagos).getByText('2 of 5 steps')).toBeInTheDocument();
    await userEvent.click(within(lagos).getByLabelText('Final payment made'));
    expect(await within(lagos).findByText('3 of 5 steps')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Start offboarding' }));
    const dialog = await screen.findByRole('dialog');
    const submit = () => within(dialog).getByRole('button', { name: 'Start offboarding' });
    await userEvent.click(submit());
    expect(await within(dialog).findByText('Choose a supplier.')).toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Supplier'), 'SUP-1001');
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Cost');
    await userEvent.type(within(dialog).getByLabelText('Target date'), '2027-01-31');
    await userEvent.click(submit());
    expect(await screen.findByText('Bharat Steelworks')).toBeInTheDocument();
  });

  it('is read-only for a viewer', async () => {
    await loginAs('viewer');
    renderWithProviders({ path: '/lifecycle?tab=offboarding', routes });
    const cards = await screen.findAllByTestId('offboarding');
    expect(screen.queryByRole('button', { name: 'Start offboarding' })).toBeNull();
    within(cards[0]).getAllByRole('checkbox').forEach((c) => expect(c).toBeDisabled());
  });

  it('spreads the 5 KPI tiles so no row has an orphan (2 -> 3 -> 5 columns)', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/lifecycle', routes });
    const grid = await screen.findByTestId('lifecycle-kpis');
    const cells = await within(grid).findAllByTestId('kpi-cell');
    expect(cells).toHaveLength(5);
    // 2 columns with the fifth tile spanning both, then 5 across; nothing forces a minimum width.
    const list = cells[0].parentElement!;
    expect(list.className).toContain('grid-cols-2');
    expect(list.className).toContain('[&>*:last-child]:col-span-2');
    expect(list.className).toContain('lg:grid-cols-5');
    expect(grid.innerHTML).not.toMatch(/repeat\(60|min-w-\[/);
  });

  it('shows the first 8 cards of a long column and the rest on request', async () => {
    const many = Array.from({ length: 51 }, (_, i) => sup(`Supplier ${String(i).padStart(2, '0')}`, 'ACTIVE', 100 - i));
    server.use(http.get('*/api/v1/lifecycle/suppliers', () => HttpResponse.json({ results: many })));
    await loginAs('viewer');
    renderWithProviders({ path: '/lifecycle', routes });
    const active = await screen.findByRole('region', { name: 'Active stage' });
    expect(within(active).getAllByRole('listitem')).toHaveLength(8);
    await userEvent.click(within(active).getByRole('button', { name: 'Show all 51' }));
    expect(within(active).getAllByRole('listitem')).toHaveLength(51);
  });
});
