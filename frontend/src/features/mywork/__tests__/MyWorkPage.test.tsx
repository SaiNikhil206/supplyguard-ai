import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/server';
import { resetLifecycleMock } from '@/mocks/handlers/lifecycle';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { getWorkItems, WORK_KINDS } from '../api';

async function serious(container: HTMLElement) {
  const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

const rows = async () => within(await screen.findByRole('list', { name: 'Work items' })).getAllByRole('listitem');

const zeroCounts = Object.fromEntries(WORK_KINDS.map((k) => [k, 0]));

describe('My work (R-24)', () => {
  beforeEach(() => resetLifecycleMock());

  it('a manager sees cases to approve with a link to the case, and is axe clean', async () => {
    await loginAs('manager');
    const { container } = renderWithProviders({ path: '/my-work' });
    expect(await screen.findByRole('heading', { level: 1, name: 'My work' })).toBeInTheDocument();
    const items = await rows();
    const approval = items.find((li) => within(li).queryByText('Approval needed'));
    expect(approval).toBeDefined();
    expect(within(approval!).getByRole('link', { name: /^Open case:/ }).getAttribute('href')).toMatch(/^\/risk\/RC-/);
    expect(await serious(container)).toEqual([]);
  });

  it('writes dates as words, not as 2026-10-23, and joins facts without middle dots', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/my-work' });
    const list = await screen.findByRole('list', { name: 'Work items' });
    expect(list.textContent).toMatch(/(expired|expires) on \d{1,2} \w{3,4} \d{4}/);
    expect(list.textContent).not.toMatch(/\d{4}-\d{2}-\d{2}|·/);
  });

  it('says the case title the backend generated in plain words, not event codes', async () => {
    await loginAs('manager');
    const [first] = (await getWorkItems('', 1)).results;
    server.use(
      http.get('*/api/v1/me/work-items', () =>
        HttpResponse.json({
          count: 1,
          next: null,
          previous: null,
          counts_by_kind: { ...zeroCounts, [first.kind]: 1 },
          results: [{ ...first, title: 'Approval needed: Shakti: FACTORY_OUTAGE affects 2 open PO(s)' }],
        }),
      ),
    );
    renderWithProviders({ path: '/my-work' });
    const list = await screen.findByRole('list', { name: 'Work items' });
    expect(within(list).getByText('Approval needed: Shakti: factory outage affects 2 open POs')).toBeInTheDocument();
    expect(within(list).getByRole('link').getAttribute('aria-label')).not.toMatch(/FACTORY_OUTAGE|\(s\)/);
  });

  it('has a nav entry marked current', async () => {
    await loginAs('manager');
    renderWithProviders({ path: '/my-work' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'My work' })).toHaveAttribute('aria-current', 'page');
  });

  it('a viewer sees no approval, execution or stage request items', async () => {
    await loginAs('viewer');
    const body = await getWorkItems('', 1);
    expect(body.counts_by_kind.CASE_NEEDS_APPROVAL).toBe(0);
    expect(body.counts_by_kind.EXECUTION_FAILED).toBe(0);
    expect(body.counts_by_kind.STAGE_REQUEST).toBe(0);
    expect(body.results.every((i) => i.kind.startsWith('DOCUMENT_'))).toBe(true);

    renderWithProviders({ path: '/my-work' });
    await screen.findByRole('heading', { level: 1, name: 'My work' });
    await waitFor(() => expect(screen.queryByRole('status', { name: 'Loading your work' })).not.toBeInTheDocument());
    expect(screen.queryByText('Approval needed')).not.toBeInTheDocument();
  });

  it.each([
    ['manager', true],
    ['viewer', false],
  ])('words the empty state and page help for a %s', async (username, decides) => {
    server.use(
      http.get('*/api/v1/me/work-items', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [], counts_by_kind: zeroCounts }),
      ),
    );
    await loginAs(username);
    const user = userEvent.setup();
    renderWithProviders({ path: '/my-work' });
    expect(await screen.findByRole('heading', { name: 'Nothing is waiting for you' })).toBeInTheDocument();
    expect(screen.queryAllByText(/approvals, failed executions/i).length > 0).toBe(decides);
    await user.click(screen.getByRole('button', { name: 'Help for this page' }));
    const dialog = await screen.findByRole('dialog', { name: 'About this page' });
    expect(/approvals/i.test(dialog.textContent ?? '')).toBe(decides);
  });

  it('filters by type', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    renderWithProviders({ path: '/my-work' });
    await rows();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by type' }), 'CASE_NEEDS_APPROVAL');
    await waitFor(async () => {
      for (const li of await rows()) expect(within(li).getByText('Approval needed')).toBeInTheDocument();
    });
  });

  it('shows an empty state with a next action when nothing is waiting', async () => {
    server.use(
      http.get('*/api/v1/me/work-items', () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [], counts_by_kind: zeroCounts }),
      ),
    );
    await loginAs('manager');
    const { container } = renderWithProviders({ path: '/my-work' });
    expect(await screen.findByRole('heading', { name: 'Nothing is waiting for you' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View risk cases' })).toBeInTheDocument();
    expect(await serious(container)).toEqual([]);
  });

  it('shows an error with a retry', async () => {
    server.use(
      http.get('*/api/v1/me/work-items', () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Boom', details: {}, correlation_id: 'c-1' } }, { status: 500 }),
      ),
    );
    await loginAs('manager');
    renderWithProviders({ path: '/my-work' });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your work');
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });
});
