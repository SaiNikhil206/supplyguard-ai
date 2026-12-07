import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http } from 'msw';
import { server } from '@/mocks/server';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('login page (R-29)', () => {
  it('shows brand, trust badges and footer credit', async () => {
    renderWithProviders({ path: '/login' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getAllByAltText('EasyStepIn logo').length).toBeGreaterThan(0);
    const trust = screen.getByRole('list', { name: 'Trust and compliance' });
    for (const t of ['Boomi Platinum Partner', 'Multi-tenant', 'Audit trail', 'WCAG 2.2 AA']) {
      expect(trust).toHaveTextContent(t);
    }
    expect(screen.getByText(/Built by EasyStepIn/)).toHaveTextContent(/v\d+\.\d+\.\d+/);
  });

  it('show/hide password toggles the input type and announces state', async () => {
    renderWithProviders({ path: '/login' });
    const user = userEvent.setup();
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    const hide = screen.getByRole('button', { name: 'Hide password' });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    await user.click(hide);
    expect(password).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Show password' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('submit shows a loading state: button disabled + busy, label changes', async () => {
    server.use(http.post('*/auth/token', async () => {
      await delay('infinite');
    }));
    renderWithProviders({ path: '/login' });
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'demo123');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    const busy = await screen.findByRole('button', { name: /Signing in/ });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');
  });

  it('remember me is a labelled checkbox; forgot password is inert with an explanation', async () => {
    renderWithProviders({ path: '/login' });
    const user = userEvent.setup();
    const box = await screen.findByRole('checkbox', { name: 'Remember me' });
    expect(box).not.toBeChecked();
    await user.click(box);
    expect(box).toBeChecked();
    const forgot = screen.getByRole('button', { name: 'Forgot password?' });
    expect(forgot).toHaveAttribute('aria-disabled', 'true');
    await user.hover(forgot);
    expect((await screen.findAllByText('Contact your admin to reset your password')).length).toBeGreaterThan(0);
  });
});
