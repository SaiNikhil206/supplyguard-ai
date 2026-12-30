import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { axe } from 'vitest-axe';
import { server } from '@/mocks/server';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { sumByCurrency } from './exposure';

const PAGE = '/suppliers/SUP-1008';
const page = <T,>(results: T[], next: string | null = null) => HttpResponse.json({ count: results.length, next, previous: null, results });
const riskCase = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  status: 'PENDING_APPROVAL',
  severity: 'HIGH',
  supplier_id: 'SUP-1008',
  supplier_name: 'S',
  event_type: 'FACTORY_OUTAGE',
  title: `Title of ${id}`,
  risk_score: 70,
  affected_po_count: 1,
  exposure: { amount: '100.00', currency: 'INR' },
  created_at: '2026-12-02T10:00:00Z',
  updated_at: '2026-12-02T10:00:00Z',
  ...over,
});
const lifecycleRow = (over: Record<string, unknown> = {}) => ({
  id: 'SUP-1008',
  name: 'S',
  category: 'C',
  country: 'IN',
  stage: 'UNDER_REVIEW',
  days_in_stage: 9,
  owner: 'Meera Nair',
  score: 81,
  ...over,
});
const scorecard = {
  supplier_id: 'SUP-1008',
  supplier_name: 'S',
  grade: 'B',
  overall_score: 81,
  on_time_pct: 90,
  quality_ppm: 40000,
  quality_acceptance_pct: 96,
  cost_variance_pct: 0,
  responsiveness_hours: 24,
  trend: [{ month: '2026-12', on_time_pct: 90, quality_pct: 96, cost_variance_pct: 0, responsiveness_hours: 24 }],
};
const auditRow = (id: number, entity_type: string, entity_id: string, action: string, data: Record<string, unknown> = {}) => ({
  id,
  timestamp: '2026-12-03T09:00:00Z',
  actor: 'USR-1',
  action,
  entity_type,
  entity_id,
  correlation_id: null,
  data,
});
const region = (name: string) => screen.findByRole('region', { name });
const settled = () => waitFor(() => expect(screen.queryAllByTestId('section-loading')).toHaveLength(0));

/** Every section has data. */
function populated() {
  server.use(
    http.get('*/api/v1/risk-cases', () =>
      page([
        riskCase('RC-1'),
        riskCase('RC-2', { status: 'REJECTED', exposure: { amount: '50.00', currency: 'USD' } }),
        riskCase('RC-3', { status: 'CLOSED', exposure: { amount: '999.00', currency: 'INR' } }),
        riskCase('RC-4', { supplier_id: 'SUP-1001' }),
      ]),
    ),
    http.get('*/api/v1/lifecycle/suppliers', () => HttpResponse.json({ results: [lifecycleRow()] })),
    http.get('*/api/v1/lifecycle/documents', () =>
      HttpResponse.json({
        results: [{ id: 'D1', supplier_id: 'SUP-1008', supplier_name: 'S', type: 'ISO_9001', status: 'VALID', expires_on: '2027-03-01' }],
      }),
    ),
    http.get('*/api/v1/lifecycle/scorecards/:id', () => HttpResponse.json(scorecard)),
    http.get('*/api/v1/audit', ({ request }) => {
      const type = new URL(request.url).searchParams.get('entity_type');
      if (type === 'Supplier')
        return page([auditRow(1, 'Supplier', 'SUP-1008', 'lifecycle.agent.suggested'), auditRow(2, 'Supplier', 'SUP-1001', 'other.supplier')]);
      if (type === 'StageRequest') return page([auditRow(3, 'StageRequest', 'SRQ-1', 'lifecycle.stage.requested', { supplier_id: 'SUP-1008' })]);
      return page([]);
    }),
  );
}

/** Every section has nothing. */
function empty() {
  server.use(
    http.get('*/api/v1/risk-cases', () => page([])),
    http.get('*/api/v1/lifecycle/suppliers', () => HttpResponse.json({ results: [] })),
    http.get('*/api/v1/lifecycle/documents', () => HttpResponse.json({ results: [] })),
    http.get('*/api/v1/audit', () => page([])),
  );
}

describe('Supplier 360 sections', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('adds up exposure per currency only', () => {
    const rows = [riskCase('a'), riskCase('b'), riskCase('c', { exposure: { amount: '5.50', currency: 'USD' } })];
    expect(sumByCurrency(rows as never)).toEqual([
      { currency: 'INR', amount: '200.00' },
      { currency: 'USD', amount: '5.50' },
    ]);
  });

  it('shows exposure, cases, lifecycle, documents, scorecard and audit trail', async () => {
    populated();
    renderWithProviders({ path: PAGE });
    const exposure = await region('Open orders and exposure');
    await settled();
    expect(within(exposure).getByText('₹100')).toBeInTheDocument(); // closed case left out
    expect(within(exposure).getByText('$50')).toBeInTheDocument(); // rejected is still open

    const cases = await region('Risk cases');
    expect(within(cases).getAllByRole('listitem')).toHaveLength(3);
    expect(within(cases).getByRole('link', { name: 'Open RC-1' })).toHaveAttribute('href', '/risk?case=RC-1');

    const lifecycle = await region('Lifecycle and documents');
    expect(within(lifecycle).getByText('Under review')).toBeInTheDocument();
    expect(within(lifecycle).getByText('Meera Nair')).toBeInTheDocument();
    expect(within(lifecycle).getByText('Expiry date 1 Mar 2027')).toBeInTheDocument();
    expect(within(lifecycle).getAllByText('Missing')).toHaveLength(3); // the other required documents

    const score = await region('Scorecard');
    expect(await within(score).findByText('B, 81 out of 100')).toBeInTheDocument();
    expect(within(score).getByText('Orders not late, Dec 2026')).toBeInTheDocument();
    expect(within(score).getByText('Not measured')).toBeInTheDocument();

    const trail = await within(await region('Audit trail')).findByRole('list', { name: 'Audit trail' });
    expect(within(trail).getAllByRole('listitem')).toHaveLength(2); // other supplier left out
    expect(within(trail).getByText('Lifecycle stage requested')).toBeInTheDocument();
  });

  it('says so when a section has no data', async () => {
    empty();
    renderWithProviders({ path: PAGE });
    await region('Audit trail');
    await settled();
    expect(screen.getByText('No open case')).toBeInTheDocument();
    expect(screen.getByText('No risk case is linked to this supplier.')).toBeInTheDocument();
    expect(screen.getByText('No lifecycle record for this supplier.')).toBeInTheDocument();
    expect(screen.getByText(/No document records for this supplier/)).toBeInTheDocument();
    expect(screen.getByText('No lifecycle record for this supplier, so no score is shown.')).toBeInTheDocument();
    expect(screen.queryByText('Not scored at this stage.')).not.toBeInTheDocument();
    expect(screen.getByText('No supplier, stage request or offboarding events recorded.')).toBeInTheDocument();
  });

  it('gives no grade while the stage is unscored', async () => {
    populated();
    server.use(http.get('*/api/v1/lifecycle/suppliers', () => HttpResponse.json({ results: [lifecycleRow({ score: null })] })));
    renderWithProviders({ path: PAGE });
    const score = await region('Scorecard');
    expect(await within(score).findByText('Not scored at this stage.')).toBeInTheDocument();
    expect(within(score).queryByText('Grade')).not.toBeInTheDocument();
  });

  it('keeps the other sections when one request fails, and states partial coverage', async () => {
    populated();
    server.use(
      http.get('*/api/v1/risk-cases', () => page([riskCase('RC-1')], 'next')),
      http.get('*/api/v1/lifecycle/documents', () => HttpResponse.json({ error: { code: 'X', message: 'boom' } }, { status: 500 })),
      http.get('*/api/v1/audit', () => page([], 'next')),
    );
    renderWithProviders({ path: PAGE });
    await region('Audit trail');
    await settled();
    expect(screen.getByText('Could not load documents')).toBeInTheDocument();
    expect(screen.queryByText(/No document records/)).not.toBeInTheDocument();
    expect(screen.getByText('Under review')).toBeInTheDocument();
    expect(screen.getByText('Taken from the latest 100 cases only')).toBeInTheDocument();
    expect(screen.getByText('None found in the latest 100 events of each record type.')).toBeInTheDocument();
  });

  it('states the search limit under a partial list of events', async () => {
    populated();
    server.use(http.get('*/api/v1/audit', () => page([auditRow(1, 'Supplier', 'SUP-1008', 'lifecycle.agent.suggested')], 'next')));
    renderWithProviders({ path: PAGE });
    const audit = await region('Audit trail');
    expect(await within(audit).findByRole('list', { name: 'Audit trail' })).toBeInTheDocument();
    expect(within(audit).getByText('Older events may exist: only the latest 100 events of each record type were searched.')).toBeInTheDocument();
  });

  it('asks for no audit events when the role may not read them', async () => {
    await loginAs('viewer');
    populated();
    let audit = 0;
    server.use(
      http.get('*/api/v1/audit', () => {
        audit += 1;
        return page([]);
      }),
    );
    renderWithProviders({ path: PAGE });
    expect(await within(await region('Audit trail')).findByText('Your role cannot view the audit trail.')).toBeInTheDocument();
    await settled();
    expect(audit).toBe(0);
  });

  it('has no axe violations once loaded', async () => {
    populated();
    const { container } = renderWithProviders({ path: PAGE });
    await within(await region('Audit trail')).findByRole('list', { name: 'Audit trail' });
    await within(await region('Scorecard')).findByText('Not measured');
    await settled();
    const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations).toEqual([]);
  });

  it('is reachable by keyboard from the supplier list and across the new links', async () => {
    const user = userEvent.setup();
    populated();
    const { router } = renderWithProviders({ path: '/suppliers' });
    const [row] = await screen.findAllByRole('link', { name: /Precision|Ltd|GmbH/ });
    row.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/suppliers\/SUP-/));
    await router.navigate(PAGE);
    await within(await region('Audit trail')).findByRole('list', { name: 'Audit trail' });
    await settled();
    const wanted = ['Open RC-1', 'Manage in Supplier Lifecycle', 'Open Audit Center'].map((name) => screen.getByRole('link', { name }));
    const reached = new Set<Element>();
    for (let i = 0; i < 200 && reached.size < wanted.length; i++) {
      await user.tab();
      if (document.activeElement && wanted.includes(document.activeElement as HTMLElement)) reached.add(document.activeElement);
    }
    expect(reached.size).toBe(wanted.length);
  });
});

describe('Supplier 360 layout (R-30)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('keeps every card at its own height, so none is stretched over empty space', async () => {
    populated();
    renderWithProviders({ path: PAGE });
    await settled();
    const orders = await region('Open orders and exposure');
    expect(orders.parentElement).toHaveClass('xl:columns-2');
    expect(orders.firstElementChild).not.toHaveClass('h-full');
    const history = screen.getByRole('heading', { name: 'Disruption history' }).closest('.rounded-lg');
    expect(history).not.toHaveClass('flex-1');
    expect((await screen.findByText(/The quality estimate is/)).closest('.max-w-\\[68ch\\]')).not.toBeNull();
  });
});
