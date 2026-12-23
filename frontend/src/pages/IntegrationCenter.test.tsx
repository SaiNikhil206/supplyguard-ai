import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { integrationStatusFixture } from '@/mocks/admin/integrations';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { setErpStatusMock } from '@/mocks/handlers/erpStatus';

const URL = '*/api/v1/integrations/status';

describe('IntegrationCenter (real wire shape)', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('maps REACHABLE boomi to an Up card with latency and shows 24h event counts', async () => {
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Integration Center' })).toBeInTheDocument();
    const card = await screen.findByTestId('connection-CON-BOOMI-INT');
    expect(within(card).getByText('Up')).toBeInTheDocument();
    expect(within(card).getByText('182 ms')).toBeInTheDocument();
    expect(await screen.findByText('Both connections are healthy')).toBeInTheDocument();
    expect(within(screen.getByTestId('events-published')).getByText('12')).toBeInTheDocument();
    expect(within(screen.getByTestId('events-publish-failed')).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByTestId('events-needs-correction')).getByText('2')).toBeInTheDocument();
  });

  it('UNREACHABLE boomi is Down and reveals the probe error', async () => {
    server.use(http.get(URL, () => HttpResponse.json(integrationStatusFixture({ status: 'UNREACHABLE', reachable: false, latency_ms: null }))));
    renderWithProviders({ path: '/integrations' });
    const card = await screen.findByTestId('connection-CON-BOOMI-INT');
    expect(within(card).getByText('Down')).toBeInTheDocument();
    await userEvent.click(within(card).getByRole('button', { name: /show last error/i }));
    expect(within(card).getByText('UNREACHABLE')).toBeInTheDocument();
  });

  it('NOT_CONFIGURED boomi shows the fallback note', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json(integrationStatusFixture({ status: 'NOT_CONFIGURED', configured: false, reachable: null, latency_ms: null, checked_at: null, host: '' })),
      ),
    );
    renderWithProviders({ path: '/integrations' });
    const card = await screen.findByTestId('connection-CON-BOOMI-INT');
    expect(within(card).getByText('Fallback')).toBeInTheDocument();
    expect(within(card).getByText(/Boomi is not configured/)).toBeInTheDocument();
  });

  it('refresh button refetches', async () => {
    let calls = 0;
    server.use(
      http.get(URL, () => {
        calls += 1;
        return HttpResponse.json(integrationStatusFixture());
      }),
    );
    renderWithProviders({ path: '/integrations' });
    await screen.findByText('Both connections are healthy');
    expect(calls).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(calls).toBe(2));
  });

  it('shows error state and retries on a server error', async () => {
    let fail = true;
    server.use(
      http.get(URL, () =>
        fail
          ? HttpResponse.json(
              { error: { code: 'DOWNSTREAM_ERROR', message: 'Status service unavailable.', details: {}, correlation_id: 'cid-1' } },
              { status: 502 },
            )
          : HttpResponse.json(integrationStatusFixture()),
      ),
    );
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Status service unavailable.');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Both connections are healthy')).toBeInTheDocument();
  });

  it('403 shows an access message without Retry', async () => {
    server.use(
      http.get(URL, () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'Permission denied.', details: {}, correlation_id: 'cid-2' } }, { status: 403 }),
      ),
    );
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  });

  it('lays systems out as one status grid (ERP + connections) with no orphan: every cell fills its row', async () => {
    renderWithProviders({ path: '/integrations' });
    const grid = await screen.findByTestId('status-grid');
    const cells = within(grid).getAllByTestId('status-cell');
    expect(cells).toHaveLength(2); // ERP + 1 Boomi connection
    // Cards grow to fill their row, so none is orphaned, and none forces a minimum width.
    for (const c of cells) expect(c).toHaveClass('grow', 'basis-full', 'min-w-0');
    expect(grid.outerHTML).not.toMatch(/repeat\(60|min-w-\[/);
    expect(within(grid).getByTestId('erp-card')).toBeInTheDocument();
  });

  it('names the one connection that is down first', async () => {
    setErpStatusMock({ status: 'down', last_error: 'ERP is not reachable', latency_ms: null, last_sync_at: null });
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('The ERP is down and Boomi is healthy')).toBeInTheDocument();
    expect(within(screen.getByTestId('erp-card')).getByText('ERP is not reachable')).toBeInTheDocument();
  });

  it('stays true when Boomi is not configured and the ERP is down', async () => {
    setErpStatusMock({ status: 'down', last_error: 'ERP is not reachable', latency_ms: null, last_sync_at: null });
    server.use(
      http.get(URL, () =>
        HttpResponse.json(integrationStatusFixture({ status: 'NOT_CONFIGURED', configured: false, reachable: null, latency_ms: null, checked_at: null, host: '' })),
      ),
    );
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('The ERP is down and Boomi is not configured')).toBeInTheDocument();
  });

  it('says both are down when both probes fail', async () => {
    setErpStatusMock({ status: 'down' });
    server.use(http.get(URL, () => HttpResponse.json(integrationStatusFixture({ status: 'UNREACHABLE', reachable: false, latency_ms: null }))));
    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('Both connections are down')).toBeInTheDocument();
  });

  it('drops the healthy sentence when a later refresh fails', async () => {
    renderWithProviders({ path: '/integrations' });
    await screen.findByText('Both connections are healthy');
    server.use(
      http.get(URL, () =>
        HttpResponse.json(
          { error: { code: 'DOWNSTREAM_ERROR', message: 'Status service unavailable.', details: {}, correlation_id: 'cid-3' } },
          { status: 502 },
        ),
      ),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Status service unavailable.');
    expect(screen.queryByText('Both connections are healthy')).not.toBeInTheDocument();
    expect(screen.getAllByTestId('erp-card')).toHaveLength(1);
  });
});
