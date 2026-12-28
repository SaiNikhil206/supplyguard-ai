import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { setErpStatusMock } from '@/mocks/handlers/erpStatus';
import { riskCaseDetail45 } from '@/mocks/fixtures';
import { setExecutionDelay } from '@/mocks/approvals';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { SyncStatus } from '../SyncStatus';

describe('ERP status pill (header)', () => {
  it.each([
    ['connected', 'Connected'],
    ['degraded', 'Degraded'],
    ['down', 'Down'],
  ] as const)('shows %s state with the ERP name from the API', async (status, label) => {
    setErpStatusMock({ status, last_error: status === 'connected' ? null : 'Timeout talking to ERP' });
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    const pill = await screen.findByTestId('erp-pill');
    expect(pill).toHaveAttribute('aria-label', `ERP: SupplyGuard ERP (built-in), ${label}`);
    expect(within(pill).getByText('SupplyGuard ERP (built-in)')).toBeInTheDocument();
    expect(within(pill).getByText(label)).toBeInTheDocument();
  });

  it('renders whatever display_name the API returns (SAP)', async () => {
    setErpStatusMock({ erp_type: 'sap', display_name: 'SAP S/4HANA' });
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    expect(await screen.findByText('SAP S/4HANA')).toBeInTheDocument();
    expect(screen.queryByText('SupplyGuard ERP (built-in)')).not.toBeInTheDocument();
  });

  it('shows last sync and last error in the tooltip', async () => {
    setErpStatusMock({ status: 'degraded', last_error: 'Slow responses from ERP' });
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    await userEvent.hover(await screen.findByTestId('erp-pill'));
    expect((await screen.findAllByText(/Last error: Slow responses from ERP/)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Last sync:/).length).toBeGreaterThan(0);
  });

  it('shows a neutral unknown pill on error', async () => {
    server.use(http.get('*/api/v1/integrations/erp-status', () => HttpResponse.json({}, { status: 500 })));
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    expect(await screen.findByLabelText('ERP status unknown')).toBeInTheDocument();
  });

  it('links to /integrations for admin', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    expect(await screen.findByTestId('erp-pill')).toHaveAttribute('href', '/integrations');
  });

  it.each(['viewer', 'manager'])('%s: no pill and no request', async (user) => {
    let requests = 0;
    server.use(
      http.get('*/api/v1/integrations/erp-status', () => {
        requests += 1;
        return HttpResponse.json({}, { status: 403 });
      }),
    );
    await loginAs(user);
    renderWithProviders({ path: '/' });
    await screen.findByTestId('exposure-hero');
    expect(screen.queryByTestId('erp-pill')).not.toBeInTheDocument();
    expect(screen.queryByTestId('erp-pill-loading')).not.toBeInTheDocument();
    expect(requests).toBe(0);
  });

  it.each([
    ['degraded', 1],
    ['down', 1],
    ['connected', 0],
  ] as const)('%s: %i problem icon(s) for phones', async (status, icons) => {
    setErpStatusMock({ status });
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    const pill = await screen.findByTestId('erp-pill');
    expect(within(pill).queryAllByTestId('erp-problem-icon')).toHaveLength(icons);
  });
});

describe('Integration Center ERP card', () => {
  it('shows type, name, status, last sync, latency and last error', async () => {
    setErpStatusMock({ erp_type: 'sap', display_name: 'SAP S/4HANA', status: 'degraded', latency_ms: 950, last_error: 'BAPI timeout' });
    await loginAs('admin');
    renderWithProviders({ path: '/integrations' });
    const card = await screen.findByTestId('erp-card');
    expect(await within(card).findByText('SAP S/4HANA')).toBeInTheDocument();
    expect(within(card).getByText('sap')).toBeInTheDocument();
    expect(within(card).getByText('Degraded')).toBeInTheDocument();
    expect(within(card).getByText('950 ms')).toBeInTheDocument();
    expect(within(card).getByText('BAPI timeout')).toBeInTheDocument();
    expect(within(card).getByText('Last sync')).toBeInTheDocument();
  });
});

describe('Integration Center ERP card edge states', () => {
  it('shows ERP status unknown on error', async () => {
    server.use(http.get('*/api/v1/integrations/erp-status', () => HttpResponse.json({}, { status: 500 })));
    await loginAs('admin');
    renderWithProviders({ path: '/integrations' });
    const card = await screen.findByTestId('erp-card');
    expect(await within(card).findByText('ERP status unknown.')).toBeInTheDocument();
  });

  it('shows "never" when there was no sync yet', async () => {
    setErpStatusMock({ last_sync_at: null });
    await loginAs('admin');
    renderWithProviders({ path: '/integrations' });
    const card = await screen.findByTestId('erp-card');
    expect(await within(card).findByText('never')).toBeInTheDocument();
  });
});

describe('Sync status in the case detail', () => {
  it('shows synced and failed executions', async () => {
    const exec = (id: string, status: 'SUCCEEDED' | 'FAILED') => ({
      id,
      recommendation_id: 'REC-1',
      status,
      started_at: '2026-11-26T13:00:05Z',
      finished_at: '2026-11-26T13:00:40Z',
      error: status === 'FAILED' ? 'PO creation rejected by ERP' : null,
      retryable: false,
    });
    server.use(
      http.get('*/api/v1/risk-cases/:id', () =>
        HttpResponse.json({ ...riskCaseDetail45, executions: [exec('EXE-A', 'SUCCEEDED'), exec('EXE-B', 'FAILED')] }),
      ),
    );
    await loginAs('admin');
    renderWithProviders({ path: '/risk/RC-000045' });
    const region = await screen.findByRole('region', { name: 'Executions' });
    const states = within(region).getAllByTestId('erp-sync').map((n) => n.getAttribute('data-sync-state'));
    expect(states).toEqual(['synced', 'failed']);
    expect(within(region).getByText(/Synced to ERP at /)).toBeInTheDocument();
    expect(within(region).getByText('PO creation rejected by ERP')).toBeInTheDocument();
  });
});

describe('Sync status on executions', () => {
  it('renders synced, pending and failed states', () => {
    render(
      <>
        <SyncStatus execution={{ status: 'SUCCEEDED', finished_at: '2026-11-26T13:00:40Z', error: null }} />
        <SyncStatus execution={{ status: 'RUNNING', finished_at: null, error: null }} />
        <SyncStatus execution={{ status: 'FAILED', finished_at: '2026-11-26T13:00:40Z', error: 'ERP timeout' }} />
      </>,
    );
    expect(screen.getByText(/Synced to ERP at /)).toBeInTheDocument();
    expect(screen.getByText('Pending sync')).toBeInTheDocument();
    expect(screen.getByText('Sync failed')).toBeInTheDocument();
    expect(screen.getByText('ERP timeout')).toBeInTheDocument();
  });

  it('Approval Center: seeded failed execution shows Sync failed', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/approvals?case=RC-000042' });
    const sync = await screen.findByTestId('erp-sync');
    expect(sync.getAttribute('data-sync-state')).toBe('failed');
    expect(screen.getByText('Sync failed')).toBeInTheDocument();
  });

  it('Approval Center: approving moves pending sync to synced', async () => {
    setExecutionDelay(1500); // wide enough that a loaded CI run still sees "Pending sync"
    await loginAs('manager');
    renderWithProviders({ path: '/approvals?case=RC-000045' });
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm approval' }));
    expect(await screen.findByText('Pending sync')).toBeInTheDocument();
    expect(await screen.findByText(/Synced to ERP at /, undefined, { timeout: 6000 })).toBeInTheDocument();
  });
});
