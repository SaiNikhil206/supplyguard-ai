/** Empty tenant: every list page says what is missing and offers a next action (R-24). */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { buildBilling } from '@/mocks/handlers/aiUsage';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

const page = { count: 0, next: null, previous: null, results: [] };
const empty = (path: string, body: unknown = page) => http.get(`*/api/v1${path}`, () => HttpResponse.json(body as never));

async function visit(path: string, title: string | RegExp, action: string, role: 'link' | 'button') {
  await loginAs('admin');
  renderWithProviders({ path });
  const main = await screen.findByRole('main');
  expect(await within(main).findByText(title)).toBeInTheDocument();
  expect(within(main).getByRole(role, { name: action })).toBeInTheDocument();
}

describe('empty states (R-24)', () => {
  beforeEach(() => {
    server.use(
      empty('/suppliers'),
      empty('/risk-cases'),
      empty('/audit'),
      empty('/lifecycle/suppliers', { results: [] }),
      empty('/lifecycle/documents', { results: [] }),
      empty('/lifecycle/offboardings', { results: [] }),
      empty('/lifecycle/stage-requests'),
      empty('/users'),
    );
  });

  it.each([
    ['/suppliers', 'No suppliers yet', 'Check again', 'button'],
    ['/suppliers?risk_level=HIGH', 'No suppliers match these filters', 'Show all suppliers', 'button'],
    ['/risk', 'No risk cases yet', 'View suppliers', 'link'],
    ['/risk?severity=HIGH', 'No cases match these filters', 'Show all cases', 'button'],
    ['/approvals', 'No approvals waiting', 'Open risk cases', 'link'],
    ['/audit', 'No audit events yet', 'Open risk cases', 'link'],
    ['/audit?action=nothing', 'No audit events match', 'Show all events', 'button'],
    ['/lifecycle', 'No suppliers in the pipeline yet', 'View suppliers', 'link'],
    ['/lifecycle?tab=documents', 'No documents on file', 'Open the pipeline', 'link'],
    ['/lifecycle?tab=scorecard', 'No suppliers to score', 'Open the pipeline', 'link'],
    ['/lifecycle?tab=offboarding', 'No offboardings', 'Start the first offboarding', 'button'],
    ['/lifecycle?tab=approvals', 'No pending approvals', 'Open the pipeline', 'link'],
    ['/recommendations', 'No cases with recommendations', 'Open Risk Command Center', 'link'],
  ] as const)('%s offers a next action', async (path, title, action, role) => {
    await visit(path, title, action, role);
  });

  it('reconciliation offers a run', async () => {
    server.use(
      empty('/executions/reconciliation', {
        ...page,
        run: { id: 'REC-RUN-1', started_at: '2026-12-03T02:00:00Z', finished_at: '2026-12-03T02:00:41Z', trigger: 'SCHEDULED', checked_count: 0, drift_count: 0, drift_by_kind: { MISSING: 0, PARTIAL: 0, CHANGED_AFTER_WRITE: 0 }, status: 'COMPLETED' },
      }),
    );
    await visit('/reconciliation', 'No drift found', 'Run a check', 'button');
  });

  it('a viewer with no offboardings is sent to the pipeline, not offered to start one', async () => {
    await loginAs('viewer');
    renderWithProviders({ path: '/lifecycle?tab=offboarding' });
    const main = await screen.findByRole('main');
    expect(await within(main).findByText('No offboardings')).toBeInTheDocument();
    expect(within(main).getByRole('link', { name: 'Open the pipeline' })).toBeInTheDocument();
    expect(within(main).queryByRole('button', { name: /offboarding/i })).not.toBeInTheDocument();
  });

  it('billing without invoices links to usage', async () => {
    server.use(http.get('*/api/v1/admin/billing', () => HttpResponse.json({ ...buildBilling(), invoices: [] })));
    await visit('/admin/ai-usage?tab=billing', 'No invoices yet', 'View usage', 'link');
  });

  it('users tab offers the first user', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/settings' });
    await userEvent.click(await screen.findByRole('tab', { name: /Users & roles/ }));
    expect(await screen.findByText('No users yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add your first user' })).toBeInTheDocument();
  });
});
