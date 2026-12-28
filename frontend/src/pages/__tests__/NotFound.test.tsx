import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { loginAs } from '@/test/loginAs';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('Not found page', () => {
  it('goes to the Overview when there is no history', async () => {
    await loginAs('admin');
    window.history.replaceState(null, '');
    const { router } = renderWithProviders({ path: '/nowhere' });
    await userEvent.click(await screen.findByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('goes back one step when there is history', async () => {
    await loginAs('admin');
    window.history.replaceState({ idx: 1 }, '');
    const { router } = renderWithProviders({ path: '/risk' });
    await router.navigate('/nowhere');
    await userEvent.click(await screen.findByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/risk'));
    window.history.replaceState(null, '');
  });
});
