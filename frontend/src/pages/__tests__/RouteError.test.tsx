import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loginAs } from '@/test/loginAs';
import { renderWithProviders } from '@/test/renderWithProviders';

vi.mock('@/pages/SupplierIntelligence', () => ({
  default: () => {
    throw new Error('secret stack detail');
  },
}));
vi.mock('@/pages/Login', () => ({
  default: () => {
    throw new Error('secret stack detail');
  },
}));

describe('route error page', () => {
  beforeEach(() => {
    // React and the router report the thrown error; that is expected here.
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('stays inside the shell, hides the error and leads back to the Overview', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/suppliers' });
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByRole('heading', { level: 1, name: 'This page could not be shown' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Sidebar' })).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('secret stack detail');
    expect(document.body.textContent).not.toContain('Unexpected Application Error');

    await userEvent.click(within(alert).getByRole('link', { name: 'Go to Overview' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Executive Overview' })).toBeInTheDocument();
    expect(screen.queryByText('This page could not be shown')).not.toBeInTheDocument();
  });

  it('is a full page when sign-in fails to render', async () => {
    renderWithProviders({ path: '/login' });
    expect(await screen.findByRole('heading', { level: 1, name: 'This page could not be shown' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Sidebar' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toContain('secret stack detail');
  });
});
