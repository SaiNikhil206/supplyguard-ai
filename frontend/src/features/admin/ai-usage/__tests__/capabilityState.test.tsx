import { cloneElement, type ReactElement } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { apiFetch } from '@/api/client';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { blockWhatIfSimulator, resetAiUsageMock } from '@/mocks/handlers/aiUsage';
import { AiUsagePage } from '../AiUsagePage';

vi.mock('recharts', async (orig) => {
  const actual = await orig<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactElement }) =>
      cloneElement(children as ReactElement<{ width: number; height: number }>, { width: 600, height: 288 }),
  };
});

const API = '*/api/v1';
const routes = [{ path: '/admin/ai-usage', element: <AiUsagePage /> }];
const open = (search = '') => renderWithProviders({ path: `/admin/ai-usage${search}`, routes });

// The default seed is healthy; these tests build the Blocked state explicitly.
beforeEach(() => {
  resetAiUsageMock();
  blockWhatIfSimulator();
});

const card = (key: string) => within(screen.getByTestId(`capability-card-${key}`));

describe('capability status strip', () => {
  it('renders Active, Paused and Blocked badges per capability', async () => {
    await loginAs('admin');
    open();
    await screen.findByTestId('capability-strip');
    expect(card('risk_analyst').getByTestId('state-badge-active')).toHaveTextContent('Active');
    expect(card('evidence_check').getByTestId('state-badge-paused')).toHaveTextContent('Paused');
    expect(card('whatif_simulator').getByTestId('state-badge-blocked')).toHaveTextContent('Blocked');
    expect(card('whatif_simulator').getByText('104.2% of cap')).toBeInTheDocument();
  });

  it('shows the same badge in the Usage table and the Limits override rows', async () => {
    await loginAs('admin');
    open();
    await screen.findByTestId('capability-strip');
    const usageRow = (await screen.findByRole('cell', { name: 'What-if Simulator' })).closest('tr') as HTMLElement;
    expect(within(usageRow).getByTestId('state-badge-blocked')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Limits' }));
    const limitsRow = (await screen.findByRole('cell', { name: 'Evidence Check' })).closest('tr') as HTMLElement;
    expect(within(limitsRow).getByTestId('state-badge-paused')).toBeInTheDocument();
  });

  it('Blocked banner names the limit, value vs cap and when it fired', async () => {
    await loginAs('admin');
    open();
    const banner = await screen.findByTestId('blocked-banner-whatif_simulator');
    expect(banner).toHaveTextContent('Limit exceeded - capability stopped');
    expect(banner).toHaveTextContent('Daily token cap fired');
    expect(banner).toHaveTextContent('1,04,200 tokens');
    expect(banner).toHaveTextContent('1,00,000 tokens');
    expect(banner).toHaveTextContent('until an admin approves');
  });
});

describe('default demo seed', () => {
  it('has What-if Simulator Active at a normal percentage and no cap-exceeded banner', async () => {
    resetAiUsageMock();
    await loginAs('admin');
    open();
    await screen.findByTestId('capability-strip');
    expect(card('whatif_simulator').getByTestId('state-badge-active')).toBeInTheDocument();
    expect(card('whatif_simulator').getByText('38% of cap')).toBeInTheDocument();
    expect(screen.queryByTestId('blocked-banner-whatif_simulator')).toBeNull();
    expect(screen.queryByTestId('state-badge-blocked')).toBeNull();
  });
});

describe('ADMIN-only controls', () => {
  it('manager sees no state buttons and no banner (route returns 403)', async () => {
    await loginAs('manager');
    open();
    expect(await screen.findByText(/capability status is not available/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve and resume/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^pause /i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^resume /i })).toBeNull();
  });

  it('403s non-admins on every capability route', async () => {
    await loginAs('manager');
    const paths: [string, string][] = [
      ['GET', '/admin/ai-capabilities'],
      ['POST', '/admin/ai-capabilities/whatif_simulator/resume'],
      ['POST', '/admin/ai-capabilities/risk_analyst/pause'],
    ];
    for (const [method, path] of paths) {
      await expect(apiFetch(path, { method })).rejects.toMatchObject({ status: 403 });
    }
  });

  it('admin sees Approve and resume, Pause on Active and Resume on Paused', async () => {
    await loginAs('admin');
    open();
    expect(await screen.findByRole('button', { name: /approve and resume/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Pause Risk Analyst' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Resume Evidence Check' })).toBeEnabled();
  });
});

describe('approve and resume', () => {
  it('success: confirm dialog with comment, toast, badge returns to Active', async () => {
    let body: unknown;
    server.use(
      http.post(`${API}/admin/ai-capabilities/whatif_simulator/resume`, async ({ request }) => {
        body = await request.clone().json();
        return undefined; // fall through to the default mock handler
      }),
    );
    await loginAs('admin');
    open();
    await userEvent.click(await screen.findByRole('button', { name: /approve and resume/i }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText(/comment/i), 'Raised cap, ok to continue');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Confirm resume' }));

    expect(await screen.findByText('What-if Simulator resumed')).toBeInTheDocument();
    await waitFor(() => expect(card('whatif_simulator').getByTestId('state-badge-active')).toBeInTheDocument());
    expect(screen.queryByTestId('blocked-banner-whatif_simulator')).toBeNull();
    expect(body).toEqual({ comment: 'Raised cap, ok to continue' });
  });

  it('failure: error toast and the badge stays Blocked', async () => {
    server.use(
      http.post(`${API}/admin/ai-capabilities/whatif_simulator/resume`, () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'Backend unavailable', details: {}, correlation_id: 'c1' } }, { status: 500 }),
      ),
    );
    await loginAs('admin');
    open();
    await userEvent.click(await screen.findByRole('button', { name: /approve and resume/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Confirm resume' }));

    expect(await screen.findByText(/could not resume what-if simulator/i)).toBeInTheDocument();
    expect(card('whatif_simulator').getByTestId('state-badge-blocked')).toBeInTheDocument();
    expect(screen.getByTestId('blocked-banner-whatif_simulator')).toBeInTheDocument();
  });

  it('Cancel leaves the capability Blocked', async () => {
    await loginAs('admin');
    open();
    await userEvent.click(await screen.findByRole('button', { name: /approve and resume/i }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    expect(card('whatif_simulator').getByTestId('state-badge-blocked')).toBeInTheDocument();
  });
});

describe('manual pause and resume', () => {
  it('Pause flips Active to Paused; Resume flips Paused to Active', async () => {
    await loginAs('admin');
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Pause Risk Analyst' }));
    await waitFor(() => expect(card('risk_analyst').getByTestId('state-badge-paused')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: 'Resume Evidence Check' }));
    await waitFor(() => expect(card('evidence_check').getByTestId('state-badge-active')).toBeInTheDocument());
  });

  it('pause failure shows an error toast and the state is unchanged', async () => {
    server.use(
      http.post(`${API}/admin/ai-capabilities/risk_analyst/pause`, () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'nope', details: {}, correlation_id: 'c2' } }, { status: 500 }),
      ),
    );
    await loginAs('admin');
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Pause Risk Analyst' }));
    expect(await screen.findByText(/could not pause risk analyst/i)).toBeInTheDocument();
    expect(card('risk_analyst').getByTestId('state-badge-active')).toBeInTheDocument();
  });
});
