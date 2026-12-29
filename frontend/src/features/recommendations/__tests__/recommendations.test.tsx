import userEvent from '@testing-library/user-event';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { riskCaseDetail45, riskCaseList } from '@/mocks/fixtures';

describe('AI Recommendations', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders 5 option cards in rank order for ?case=RC-000045', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    expect(await screen.findByRole('heading', { level: 1, name: 'AI Recommendations' })).toBeInTheDocument();
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(5);
    expect(cards.map((c) => c.getAttribute('data-rank'))).toEqual(['1', '2', '3', '4', '5']);
    expect(within(cards[0]).getByText('Move 400 units of PO-1001 to SUP-1003')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to approval' })).toHaveAttribute('href', '/approvals?case=RC-000045');
  });

  it('renders the comparison table with best markers', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    const table = await screen.findByRole('table', { name: /comparison/i });
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    const row = within(table).getAllByRole('row', { name: /Inventory transfer/ })[0];
    expect(within(row).getByText('1 day')).toBeInTheDocument();
    expect(within(row).getAllByText(/Best/).length).toBeGreaterThan(0);
  });

  it('right-aligns the lead time and extra cost columns', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    const table = await screen.findByRole('table', { name: /comparison/i });
    for (const name of ['Lead time', 'Extra cost']) {
      expect(within(table).getByRole('columnheader', { name })).toHaveClass('text-right');
    }
    const row = within(table).getAllByRole('row', { name: /Inventory transfer/ })[0];
    const cells = within(row).getAllByRole('cell');
    for (const cell of cells.slice(0, 2)) expect(cell).toHaveClass('text-right');
    expect(within(cells[0]).getByText('1 day').parentElement).toHaveClass('flex-row-reverse');
  });

  it('shows Not available for a null cost', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    const card = (await screen.findAllByRole('article'))[3];
    expect(within(card).getAllByText('Not available')).toHaveLength(2);
    expect(within(card).getAllByText('Missing data').length).toBeGreaterThan(0);
  });

  it('labels unsupported options', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    const cards = await screen.findAllByRole('article');
    expect(within(cards[0]).queryByText(/cannot be approved/)).not.toBeInTheDocument();
    expect(within(cards[3]).getByText('Cannot be approved yet')).toBeInTheDocument();
    // no estimate, not marked unsupported: still says why it cannot be approved
    expect(within(cards[4]).getByText('The ERP cannot execute a transfer.')).toBeInTheDocument();
  });

  it('shows the no-viable-option reason', async () => {
    server.use(
      http.get('*/api/v1/risk-cases/RC-000045', () =>
        HttpResponse.json({
          ...riskCaseDetail45,
          recommendations: [],
          no_viable_option_reason: 'No alternate supplier has capacity.',
        }),
      ),
    );
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    expect(await screen.findByText('No alternate supplier has capacity.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('opens with the first pickable case selected when ?case is missing', async () => {
    const { router } = renderWithProviders({ path: '/recommendations' });
    expect(await screen.findByRole('link', { name: 'Go to approval' })).toHaveAttribute(
      'href',
      '/approvals?case=RC-000045',
    );
    expect(router.state.location.search).toBe('?case=RC-000045');
  });

  it('shows an error state for an unknown case', async () => {
    renderWithProviders({ path: '/recommendations?case=RC-999999' });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('renders recommendations with an analysis-pending note when analysis is null', async () => {
    const d = { ...riskCaseDetail45, analysis: null, status: 'PENDING_APPROVAL' as const };
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json(d)));
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    expect(await screen.findAllByRole('article')).toHaveLength(5);
    expect(screen.getByText('Analysis pending')).toBeInTheDocument();
  });

  it('shows only the latest round and survives an empty proposed action', async () => {
    const [first] = riskCaseDetail45.recommendations;
    const d = {
      ...riskCaseDetail45,
      recommendations: [
        { ...first, id: 'REC-OLD', round: 1, status: 'CHANGES_REQUESTED' as const },
        { ...first, id: 'REC-NEW', round: 2, proposed_action: {} },
      ],
    };
    server.use(http.get('*/api/v1/risk-cases/RC-000045', () => HttpResponse.json(d)));
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    expect(await screen.findAllByRole('article')).toHaveLength(1);
    expect(screen.getByText('REC-NEW')).toBeInTheDocument();
    expect(screen.getByText('No action details')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to approval' })).toBeInTheDocument();
  });

  it('switches the case from the header and keeps it in the URL', async () => {
    const second = { ...riskCaseList[0], id: 'RC-000046', title: 'Second case', status: 'PENDING_APPROVAL' as const };
    server.use(
      http.get('*/api/v1/risk-cases', () =>
        HttpResponse.json({ count: 2, next: null, previous: null, results: [riskCaseList[0], second] }),
      ),
    );
    const { router } = renderWithProviders({ path: '/recommendations?case=RC-000045' });
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Case' }), 'RC-000046');
    await waitFor(() => expect(router.state.location.search).toBe('?case=RC-000046'));
  });

  it('warns about data gaps but blocks only what the backend marks unsupported', async () => {
    const [first] = riskCaseDetail45.recommendations;
    const gappy = { ...first, data_gaps: ['Capacity of SUP-1003 is not confirmed'] };
    const refused = {
      ...first,
      id: 'REC-REFUSED',
      rank: 2,
      unsupported: true,
      unsupported_reasons: [{ code: 'MISSING_DATA', message: 'The supplier is not qualified for this item.' }],
      data_gaps: [],
    };
    server.use(
      http.get('*/api/v1/risk-cases/RC-000045', () =>
        HttpResponse.json({ ...riskCaseDetail45, recommendations: [gappy, refused] }),
      ),
    );
    renderWithProviders({ path: '/recommendations?case=RC-000045' });
    const [top, blocked] = await screen.findAllByRole('article');
    expect(within(top).getByText('Recommended')).toBeInTheDocument();
    expect(within(top).getByText('Capacity of SUP-1003 is not confirmed')).toBeInTheDocument();
    expect(within(top).queryByText('Cannot be approved yet')).not.toBeInTheDocument();
    expect(within(blocked).getByText('Cannot be approved yet')).toBeInTheDocument();
    expect(within(blocked).getByText('The supplier is not qualified for this item.')).toBeInTheDocument();
    const table = screen.getByRole('table', { name: /comparison/i });
    expect(within(table).getByText('1 missing')).toBeInTheDocument();
    expect(within(table).getByText('Cannot be approved')).toBeInTheDocument();
    expect(within(table).queryByText('Complete')).not.toBeInTheDocument();
  });
});
