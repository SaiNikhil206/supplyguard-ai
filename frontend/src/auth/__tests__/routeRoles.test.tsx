import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';

const navLink = (name: string) => screen.queryAllByRole('link', { name }).filter((a) => a.closest('aside'));
/** The signed-in shell is up once the sidebar has its first item. */
const shellReady = () => waitFor(() => expect(navLink('Overview').length).toBeGreaterThan(0));

describe('role-gated Integration Center and Audit Center', () => {
  it('viewer: no nav items, direct URLs show the forbidden view', async () => {
    await loginAs('viewer');
    const { unmount } = renderWithProviders({ path: '/' });
    await shellReady();
    expect(navLink('Integration Center')).toHaveLength(0);
    expect(navLink('Audit Center')).toHaveLength(0);
    unmount();

    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Integration Center' })).not.toBeInTheDocument();
  });

  it('viewer: /audit is forbidden', async () => {
    await loginAs('viewer');
    renderWithProviders({ path: '/audit' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });

  it('procurement manager: Audit yes, Integration no', async () => {
    await loginAs('manager');
    const { unmount } = renderWithProviders({ path: '/' });
    await shellReady();
    expect(navLink('Audit Center').length).toBeGreaterThan(0);
    expect(navLink('Integration Center')).toHaveLength(0);
    unmount();

    renderWithProviders({ path: '/integrations' });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });

  it('admin sees both', async () => {
    await loginAs('admin');
    renderWithProviders({ path: '/' });
    await shellReady();
    expect(navLink('Integration Center').length).toBeGreaterThan(0);
    expect(navLink('Audit Center').length).toBeGreaterThan(0);
  });
});
