import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query';
import { Providers } from '@/app/Providers';
import { createAppRouter } from '@/router';
import { loginAs } from '@/test/loginAs';

function mountHash(hash: string) {
  window.history.replaceState(null, '', `/${hash}`);
  const router = createAppRouter(); // real createHashRouter
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return { router, ...utils };
}

describe('hash router (real createHashRouter)', () => {
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('reads the route from the hash and keeps the query string', async () => {
    await loginAs('admin');
    const { router } = mountHash('#/suppliers?status=x');
    await screen.findByRole('navigation', { name: 'Main' });
    expect(router.state.location.pathname).toBe('/suppliers');
    expect(router.state.location.search).toBe('?status=x');
    expect(window.location.hash).toBe('#/suppliers?status=x');
  });

  it('/agents/* redirects inside the hash router, keeping the query', async () => {
    await loginAs('admin');
    const { router } = mountHash('#/agents/supplier-safeguard/risk?case=RC-1042');
    await screen.findByRole('navigation', { name: 'Main' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/risk/RC-1042'));
    expect(window.location.hash.startsWith('#/risk/RC-1042')).toBe(true);
  });

  it('login returns to the requested hash route with its query string', async () => {
    const { router } = mountHash('#/suppliers?status=x');
    await userEvent.type(await screen.findByLabelText('Username'), 'manager');
    await userEvent.type(screen.getByLabelText('Password'), 'demo123');
    expect(window.location.hash).toBe('#/login');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/suppliers'));
    expect(router.state.location.search).toBe('?status=x');
    expect(window.location.hash).toBe('#/suppliers?status=x');
  });
});
