import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { describe, expect, it } from 'vitest';
import { resetLifecycleMock } from '@/mocks/handlers/lifecycle';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { MAX_VIEWS, readViews, viewsKey, writeViews } from '../storage';

async function serious(container: Element) {
  const results = await axe(container, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id);
}

type User = ReturnType<typeof userEvent.setup>;

async function saveView(user: User, name: string) {
  await user.click(await screen.findByRole('button', { name: 'Save view' }));
  const dialog = await screen.findByRole('dialog', { name: 'Save view' });
  await user.type(within(dialog).getByRole('textbox', { name: 'View name' }), name);
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
}

const picker = () => screen.findByRole('combobox', { name: 'Saved views' });

describe('saved views (R-24, FR-11)', () => {
  beforeEach(() => resetLifecycleMock());

  it('suppliers: save, survive a reload, apply and delete', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    const first = renderWithProviders({ path: '/suppliers?risk_level=HIGH' });
    await saveView(user, 'High risk');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await picker()).toHaveDisplayValue('High risk');
    await waitFor(async () => expect(await picker()).toHaveFocus());
    first.unmount();

    const { router } = renderWithProviders({ path: '/suppliers' });
    const select = await picker();
    expect(select).toHaveDisplayValue('Saved views');
    await user.selectOptions(select, 'High risk');
    expect(router.state.location.search).toBe('?risk_level=HIGH');

    await user.click(screen.getByRole('button', { name: 'Delete view High risk' }));
    expect(screen.queryByRole('combobox', { name: 'Saved views' })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save view' })).toHaveFocus());
  });

  it('returns focus to Save view on cancel', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    renderWithProviders({ path: '/suppliers?risk_level=HIGH' });
    await user.click(await screen.findByRole('button', { name: 'Save view' }));
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save view' })).toHaveFocus());
  });

  it('applying a view fills the search box', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    renderWithProviders({ path: '/suppliers?search=acme' });
    await saveView(user, 'Acme');
    await user.click(await screen.findByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    await user.selectOptions(await picker(), 'Acme');
    expect(screen.getByRole('searchbox')).toHaveValue('acme');
  });

  it('refuses an empty or duplicate name, and the dialog is axe clean', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    const { router } = renderWithProviders({ path: '/suppliers?risk_level=HIGH' });
    await saveView(user, 'High risk');
    await router.navigate('/suppliers?risk_level=LOW');
    await saveView(user, 'high RISK');
    const dialog = await screen.findByRole('dialog', { name: 'Save view' });
    expect(dialog).toHaveTextContent('You already have a view with this name.');
    expect(await serious(dialog)).toEqual([]);
    await user.clear(within(dialog).getByRole('textbox', { name: 'View name' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(dialog).toHaveTextContent('Give the view a name.');
  });

  it('is private to the signed-in user', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    const first = renderWithProviders({ path: '/suppliers?risk_level=HIGH' });
    await saveView(user, 'Mine');
    first.unmount();

    await loginAs('viewer');
    renderWithProviders({ path: '/suppliers?risk_level=HIGH' });
    expect(await screen.findByRole('button', { name: 'Save view' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Saved views' })).not.toBeInTheDocument();
  });

  it('risk cases: save and apply', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    const { router } = renderWithProviders({ path: '/risk?status=PENDING_APPROVAL' });
    await saveView(user, 'Waiting');
    await router.navigate('/risk');
    await user.selectOptions(await picker(), 'Waiting');
    expect(router.state.location.search).toBe('?status=PENDING_APPROVAL');
  });

  it('lifecycle pipeline: save and apply', async () => {
    await loginAs('manager');
    const user = userEvent.setup();
    renderWithProviders({ path: '/lifecycle' });
    const search = await screen.findByRole('textbox', { name: 'Search suppliers' });
    await user.type(search, 'a');
    await saveView(user, 'Starts with a');
    await user.clear(search);
    await user.selectOptions(await picker(), 'Starts with a');
    expect(search).toHaveValue('a');
  });

  it('keys are per tenant, user and screen, and bad storage reads as no views', () => {
    expect(viewsKey('TEN-A', 'USR-1', 'SUPPLIERS')).not.toBe(viewsKey('TEN-B', 'USR-1', 'SUPPLIERS'));
    localStorage.setItem('k', 'not json');
    expect(readViews('k')).toEqual([]);
    localStorage.setItem('k', '{"a":1}');
    expect(readViews('k')).toEqual([]);
    writeViews('k', [{ id: '1', name: 'n', filters: {} }]);
    expect(readViews('k')).toHaveLength(1);
    expect(MAX_VIEWS).toBe(20);
  });
});
