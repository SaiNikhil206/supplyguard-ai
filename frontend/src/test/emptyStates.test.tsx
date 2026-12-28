/** Empty tenant: every list page says what is missing and offers a next action (R-24). */
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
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
  ] as const)('%s offers a next action', async (path, title, action, role) => {
    await visit(path, title, action, role);
  });
});
