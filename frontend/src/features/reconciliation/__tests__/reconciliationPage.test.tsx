import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { loginAs } from '@/test/loginAs';
import { renderWithProviders } from '@/test/renderWithProviders';

const URL = '*/api/v1/executions/reconciliation';

describe('Reconciliation list states', () => {
  it('clears every filter at once', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    await screen.findByRole('table', { name: 'Drift items' });
    await userEvent.selectOptions(screen.getByLabelText('Drift type'), 'MISSING');
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByLabelText('Drift type')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('keeps the filters when loading fails', async () => {
    server.use(http.get(URL, () => HttpResponse.json({ error: { code: 'DOWNSTREAM_ERROR', message: 'Boom', details: {} } }, { status: 500 })));
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    expect(await screen.findByText('Could not load the reconciliation report.')).toBeInTheDocument();
    expect(screen.getByLabelText('Drift type')).toBeInTheDocument();
  });

  it('says once that a missing order is not in the ERP', async () => {
    const run = { id: 'R1', started_at: '2026-12-03T02:00:00Z', finished_at: '2026-12-03T02:01:00Z', trigger: 'SCHEDULED', checked_count: 1, drift_count: 1, drift_by_kind: { MISSING: 1, PARTIAL: 0, CHANGED_AFTER_WRITE: 0 }, status: 'COMPLETED' };
    const item = { execution_id: 'E1', case_id: 'RC-000043', po_id: 'PO-1003', kind: 'MISSING', expected: { po_id: 'PO-1003-R', qty: 300 }, actual: null, detected_at: '2026-12-03T02:00:00Z', status: 'OPEN' };
    server.use(http.get(URL, () => HttpResponse.json({ count: 1, next: null, previous: null, results: [item], run })));
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    const table = await screen.findByRole('table', { name: 'Drift items' });
    await waitFor(() => expect(within(table).getAllByText('Not found in ERP')).toHaveLength(1));
    expect(screen.getByText('open drift item')).toBeInTheDocument();
    expect(screen.getByText('New drift shows up here after the next run.')).toBeInTheDocument();
  });
});
