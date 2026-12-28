import { screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

describe('SidebarNav (default)', () => {
  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('sg.sidebar.collapsed', '0');
    await loginAs('admin');
  });

  it('keeps the link name and describes the pending count', async () => {
    renderWithProviders({ path: '/' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    await waitFor(() => expect(within(nav).getAllByTestId('nav-badge').length).toBeGreaterThan(0));
    expect(within(nav).getByRole('link', { name: 'Approvals' })).toHaveAccessibleDescription(/\d+ waiting for approval/);
  });

  it('collapsed: links keep string classes under their tooltip and the active one is marked', async () => {
    localStorage.setItem('sg.sidebar.collapsed', '1');
    renderWithProviders({ path: '/risk' });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const active = within(nav).getByRole('link', { name: 'Risk Command Center' });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveClass('relative', 'justify-center', 'shadow-raised');
    expect(within(nav).getByRole('link', { name: 'Suppliers' })).not.toHaveClass('shadow-raised');
  });
});
