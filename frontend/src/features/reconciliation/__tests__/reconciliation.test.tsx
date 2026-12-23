import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import type { Execution } from '@/api/types';
import { ExecutionPanel } from '@/features/approvals/ExecutionPanel';
import { ReconciliationPage } from '../ReconciliationPage';
import { VerificationBadge } from '@/features/erp/VerificationBadge';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

async function serious(container: HTMLElement) {
  const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

const base: Execution = {
  id: 'EXE-T1',
  recommendation_id: 'REC-1',
  status: 'SUCCEEDED',
  started_at: '2026-12-01T10:00:00Z',
  finished_at: '2026-12-01T10:00:30Z',
  error: null,
  retryable: false,
};

describe('VerificationBadge', () => {
  it('VERIFIED shows a text label', () => {
    render(<VerificationBadge execution={{ ...base, verification_status: 'VERIFIED', verified_at: '2026-12-01T10:02:00Z', mismatch_details: null }} />);
    expect(screen.getByTestId('erp-verification')).toHaveAttribute('data-verification-status', 'VERIFIED');
    expect(screen.getByText(/^Verified/)).toBeInTheDocument();
  });

  it('PENDING shows a text label', () => {
    render(<VerificationBadge execution={{ ...base, verification_status: 'PENDING', verified_at: null }} />);
    expect(screen.getByText('Verification pending')).toBeInTheDocument();
  });

  it('renders nothing before the write synced or without a status', () => {
    const { container, rerender } = render(<VerificationBadge execution={{ ...base, status: 'RUNNING', verification_status: 'PENDING' }} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<VerificationBadge execution={base} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('MISMATCH expands to expected vs actual per field, with no auto-correct note', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <VerificationBadge
        execution={{
          ...base,
          verification_status: 'MISMATCH',
          verified_at: '2026-12-01T10:03:00Z',
          mismatch_details: [{ field: 'qty', expected: '400', actual: '250' }],
        }}
      />,
    );
    expect(screen.getByText('Mismatch')).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show mismatch details' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const table = screen.getByRole('table');
    expect(within(table).getByText('qty')).toBeInTheDocument();
    expect(within(table).getByText('400')).toBeInTheDocument();
    expect(within(table).getByText('250')).toBeInTheDocument();
    expect(screen.getByText(/No automatic correction/)).toBeInTheDocument();
    expect(await serious(container)).toEqual([]);
  });
});

describe('Execution panel', () => {
  it('shows sync then verification', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ExecutionPanel execution={{ ...base, verification_status: 'VERIFIED', verified_at: '2026-12-01T10:02:00Z' }} canRetry={false} onNotice={() => {}} />
      </QueryClientProvider>,
    );
    expect(screen.getByTestId('erp-sync')).toBeInTheDocument();
    expect(screen.getByTestId('erp-verification')).toBeInTheDocument();
  });
});

describe('Case detail executions', () => {
  it('lists VERIFIED, MISMATCH and PENDING executions of RC-000043', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/risk/RC-000043' });
    await screen.findByRole('heading', { name: 'Executions' });
    await waitFor(() => expect(screen.getAllByTestId('erp-verification')).toHaveLength(3));
    const states = screen.getAllByTestId('erp-verification').map((e) => e.getAttribute('data-verification-status'));
    expect(states).toEqual(['VERIFIED', 'MISMATCH', 'PENDING']);
  });
});

describe('Reconciliation page', () => {
  it('renders summary, note and table for an admin', async () => {
    await loginAs('admin');
    const { container } = renderWithProviders({ path: '/reconciliation' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Reconciliation' })).toBeInTheDocument();
    expect(await screen.findByTestId('last-run')).toBeInTheDocument();
    expect(screen.getByTestId('count-MISSING')).toHaveTextContent('1');
    expect(screen.getByTestId('count-PARTIAL')).toHaveTextContent('1');
    expect(screen.getByTestId('count-CHANGED_AFTER_WRITE')).toHaveTextContent('1');
    expect(screen.getByText(/No automatic correction - open the case to request a new approved change/)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Drift items' });
    expect(within(table).getAllByRole('row')).toHaveLength(5); // header + 4 (page size)
    expect(within(table).getAllByRole('link', { name: 'RC-000043' })[0]).toHaveAttribute('href', '/risk/RC-000043');
    expect(await serious(container)).toEqual([]);
  });

  it('pages through results on the server (4 per page)', async () => {
    const user = userEvent.setup();
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    const table = await screen.findByRole('table', { name: 'Drift items' });
    expect(within(table).getAllByRole('row')).toHaveLength(5);
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Drift items' })).getAllByRole('row')).toHaveLength(2));
  });

  it('filters by type and status through the API and resets to page 1', async () => {
    const user = userEvent.setup();
    await loginAs('manager');
    renderWithProviders({ path: '/reconciliation' });
    await screen.findByRole('table', { name: 'Drift items' });
    await user.selectOptions(screen.getByLabelText('Drift type'), 'MISSING');
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Drift items' })).getAllByRole('row')).toHaveLength(3));
    await user.selectOptions(screen.getByLabelText('Status'), 'RESOLVED');
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Drift items' })).getAllByRole('row')).toHaveLength(2));
    await user.selectOptions(screen.getByLabelText('Drift type'), 'PARTIAL');
    expect(await screen.findByText('No drift items match')).toBeInTheDocument();
  });

  it('filters by date range', async () => {
    const user = userEvent.setup();
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    await screen.findByRole('table', { name: 'Drift items' });
    await user.type(screen.getByLabelText('From'), '2026-12-01');
    await waitFor(() => expect(within(screen.getByRole('table', { name: 'Drift items' })).getAllByRole('row')).toHaveLength(4));
  });

  it('runs a reconciliation on demand, shows it running, then completed', async () => {
    const user = userEvent.setup();
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    await screen.findByTestId('last-run');
    await user.click(screen.getByRole('button', { name: /Run reconciliation now/ }));
    await waitFor(() => expect(screen.getByText(/On demand/)).toBeInTheDocument(), { timeout: 5000 });
    await waitFor(() => expect(screen.getByRole('button', { name: /Run reconciliation now/ })).toBeEnabled(), { timeout: 5000 });
  });
});

describe('Reconciliation API', () => {
  const call = async (path: string, init?: RequestInit) => {
    const { apiFetch } = await import('@/api/client');
    return apiFetch<unknown>(path, init);
  };

  it('envelope, kind/from/to filters and page_size', async () => {
    await loginAs('admin');
    const r = (await call('/executions/reconciliation?kind=MISSING&page_size=1')) as { count: number; next: string | null; previous: string | null; results: unknown[] };
    expect(r.count).toBe(2);
    expect(r.results).toHaveLength(1);
    expect(r.next).not.toBeNull();
    expect(r.previous).toBeNull();
    const d = (await call('/executions/reconciliation?from=2026-12-01&to=2026-12-04')) as { count: number };
    expect(d.count).toBe(3);
  });

  it('400 on an invalid kind', async () => {
    await loginAs('admin');
    await expect(call('/executions/reconciliation?kind=NOPE')).rejects.toMatchObject({ status: 400 });
  });

  it('POST /run returns 202, then 409 while in flight, then completes', async () => {
    await loginAs('manager');
    await expect(call('/executions/reconciliation/run', { method: 'POST' })).resolves.toMatchObject({ run: { status: 'RUNNING' } });
    await expect(call('/executions/reconciliation/run', { method: 'POST' })).rejects.toMatchObject({ status: 409 });
    await call('/executions/reconciliation'); // served as RUNNING
    const done = (await call('/executions/reconciliation')) as { run: { status: string } };
    expect(done.run.status).toBe('COMPLETED');
    await expect(call('/executions/reconciliation/run', { method: 'POST' })).resolves.toBeTruthy();
  });

  it('403 for viewer on GET and POST', async () => {
    await loginAs('viewer');
    await expect(call('/executions/reconciliation')).rejects.toMatchObject({ status: 403 });
    await expect(call('/executions/reconciliation/run', { method: 'POST' })).rejects.toMatchObject({ status: 403 });
  });

  it('401 without a valid token', async () => {
    const res = await fetch('http://localhost/api/v1/executions/reconciliation');
    expect(res.status).toBe(401);
  });
});

describe('Reconciliation role gating', () => {
  it('viewer: forbidden route and no nav item', async () => {
    await loginAs('viewer');
    const first = renderWithProviders({ path: '/reconciliation' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    first.unmount();
    renderWithProviders({ path: '/' });
    const navs = await screen.findAllByRole('navigation', { name: 'Main' });
    expect(within(navs[0]).queryByRole('link', { name: 'Reconciliation' })).not.toBeInTheDocument();
  });

  it('manager and admin see the nav item', async () => {
    for (const who of ['manager', 'admin']) {
      await loginAs(who);
      const view = renderWithProviders({ path: '/' });
      const navs = await screen.findAllByRole('navigation', { name: 'Main' });
      expect(within(navs[0]).getByRole('link', { name: 'Reconciliation' })).toHaveAttribute('href', '/reconciliation');
      view.unmount();
    }
  });

  it('API 403 renders the forbidden view when the page is reached without the route guard', async () => {
    await loginAs('viewer');
    renderWithProviders({ path: '/', routes: [{ path: '/', element: <ReconciliationPage /> }] });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Run reconciliation now/ })).not.toBeInTheDocument();
  });
});
