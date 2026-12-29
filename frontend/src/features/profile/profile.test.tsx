import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

describe('Profile page', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('shows the current details', async () => {
    renderWithProviders({ path: '/profile' });
    expect(await screen.findByRole('heading', { level: 1, name: 'Profile' })).toBeInTheDocument();
    expect(await screen.findByLabelText('Display name')).toHaveValue('Asha Admin');
    expect(screen.getByLabelText('Email')).toHaveValue('admin@acme.example');
    expect(screen.getByLabelText('Phone')).toBeInTheDocument();
    expect(screen.getByLabelText('Job title')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Critical risk alerts/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Weekly digest/ })).not.toBeChecked();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it('shows who you are inside the personal details card, so no card is left part empty', async () => {
    renderWithProviders({ path: '/profile' });
    const card = (await screen.findByLabelText('Display name')).closest('[data-testid="personal-details"]') as HTMLElement;
    expect(within(card).getByTestId('profile-identity')).toHaveTextContent('Asha Admin');
  });

  it('saves edits via PATCH /me, toasts, and updates the signed-in user in the header', async () => {
    let body: Record<string, unknown> | undefined;
    server.events.on('request:start', async ({ request }) => {
      if (request.method === 'PATCH') body = (await request.clone().json()) as Record<string, unknown>;
    });
    renderWithProviders({ path: '/profile' });
    const name = await screen.findByLabelText('Display name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Asha Rao');
    await userEvent.type(screen.getByLabelText('Job title'), 'Head of Procurement');
    await userEvent.click(screen.getByRole('checkbox', { name: /Weekly digest/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Profile saved')).toBeInTheDocument();
    await waitFor(() => expect(body).toMatchObject({ name: 'Asha Rao', job_title: 'Head of Procurement' }));
    expect(body?.notifications).toMatchObject({ weekly_digest: true });
    const badge = screen.getByTestId('user-badge');
    await waitFor(() => expect(within(badge).getByText('Asha Rao')).toBeInTheDocument());
    server.events.removeAllListeners();
  });

  it('validates the email before sending', async () => {
    let patched = 0;
    server.use(
      http.patch('*/api/v1/me', () => {
        patched += 1;
        return HttpResponse.json({});
      }),
    );
    renderWithProviders({ path: '/profile' });
    const email = await screen.findByLabelText('Email');
    await userEvent.clear(email);
    await userEvent.type(email, 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(patched).toBe(0);
  });

  it('shows an error toast when the save fails', async () => {
    server.use(
      http.patch('*/api/v1/me', () =>
        HttpResponse.json({ error: { code: 'DOWNSTREAM_ERROR', message: 'Boom', details: {} } }, { status: 500 }),
      ),
    );
    renderWithProviders({ path: '/profile' });
    await userEvent.click(await screen.findByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Boom')).toBeInTheDocument();
  });

  it('theme select switches the theme', async () => {
    renderWithProviders({ path: '/profile' });
    await userEvent.selectOptions(await screen.findByLabelText('Theme'), 'dark');
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'));
  });
});
