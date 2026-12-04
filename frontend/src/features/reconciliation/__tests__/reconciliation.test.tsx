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
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(within(table).getAllByRole('link', { name: 'RC-000043' })[0]).toHaveAttribute('href', '/risk/RC-000043');
    expect(await serious(container)).toEqual([]);
  });

  it('filters by type and status', async () => {
    const user = userEvent.setup();
    await loginAs('manager');
    renderWithProviders({ path: '/reconciliation' });
    const table = await screen.findByRole('table', { name: 'Drift items' });
    await user.selectOptions(screen.getByLabelText('Drift type'), 'MISSING');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    await user.selectOptions(screen.getByLabelText('Status'), 'RESOLVED');
    expect(within(table).getAllByRole('row')).toHaveLength(2);
    await user.selectOptions(screen.getByLabelText('Drift type'), 'PARTIAL');
    expect(await screen.findByText('No drift items match')).toBeInTheDocument();
  });

  it('runs a reconciliation on demand', async () => {
    const user = userEvent.setup();
    await loginAs('admin');
    renderWithProviders({ path: '/reconciliation' });
    await screen.findByTestId('last-run');
    await user.click(screen.getByRole('button', { name: /Run reconciliation now/ }));
    await waitFor(() => expect(screen.getByText(/On demand/)).toBeInTheDocument());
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
