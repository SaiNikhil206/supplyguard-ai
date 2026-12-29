import { cloneElement, type ReactElement } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { server } from '@/mocks/server';
import { buildBilling, buildUsage, resetAiUsageMock } from '@/mocks/handlers/aiUsage';
import { AiUsagePage } from '../AiUsagePage';
import { TokensChart } from '../UsageTab';
import { CAPABILITIES, type AiLimits } from '../api';
import { limitStatus, toForm, toInput, validateForm, validateLimits } from '../limits';
import { presetRange } from '../format';

// jsdom has no layout: give charts a fixed size.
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

beforeEach(() => resetAiUsageMock());

const zero = { daily_tokens: 0, monthly_tokens: 0, monthly_cost_inr: 0 };
function limits(over: Partial<AiLimits> = {}): AiLimits {
  return {
    defaults: {
      daily_token_cap: 400000,
      monthly_token_cap: 6000000,
      monthly_cost_cap_inr: 40000,
      alert_threshold_pct: 80,
      stop_threshold_pct: 100,
      enforcement: 'hard_stop',
    },
    overrides: { whatif_simulator: { daily_token_cap: 100000 } },
    current: { risk_analyst: zero, recovery_planner: zero, whatif_simulator: zero, evidence_check: zero },
    ...over,
  };
}

describe('limits validation (pure)', () => {
  const ok = toForm(limits());

  it('accepts the defaults', () => {
    expect(validateForm(ok)).toEqual({});
  });

  it('allows 0 (disabled) but rejects negative and non-numeric caps', () => {
    const f = structuredClone(ok);
    f.defaults.daily_token_cap = '0';
    f.defaults.monthly_token_cap = '0';
    f.defaults.monthly_cost_cap_inr = '0';
    expect(validateForm(f)).toEqual({});
    f.defaults.daily_token_cap = '-5';
    f.defaults.monthly_cost_cap_inr = 'abc';
    expect(Object.keys(validateForm(f)).sort()).toEqual(['defaults.daily_token_cap', 'defaults.monthly_cost_cap_inr']);
  });

  it('stop must be an integer from 1 to 100 and alert below stop', () => {
    const f = structuredClone(ok);
    f.defaults.alert_threshold_pct = '90';
    f.defaults.stop_threshold_pct = '90';
    expect(validateForm(f)['defaults.alert_threshold_pct']).toMatch(/below the stop/);
    for (const bad of ['101', '0.5', '0', '99.5']) {
      f.defaults.stop_threshold_pct = bad;
      expect(validateForm(f)['defaults.stop_threshold_pct']).toMatch(/whole number from 1 to 100/);
    }
    f.defaults.stop_threshold_pct = '100';
    f.defaults.alert_threshold_pct = '99';
    expect(validateForm(f)).toEqual({});
    f.defaults.stop_threshold_pct = '1';
    f.defaults.alert_threshold_pct = '0.5';
    expect(validateForm(f)).toEqual({});
  });

  it('blank override inherits, a bad override is flagged', () => {
    const f = structuredClone(ok);
    f.overrides.risk_analyst.daily_token_cap = '';
    expect(validateForm(f)).toEqual({});
    f.overrides.risk_analyst.daily_token_cap = '0';
    expect(validateForm(f)).toEqual({});
    f.overrides.risk_analyst.daily_token_cap = '-1';
    expect(validateForm(f)['overrides.risk_analyst.daily_token_cap']).toBeTruthy();
  });

  it('toInput keeps only filled overrides', () => {
    const input = toInput(ok);
    expect(input.overrides).toEqual({ whatif_simulator: { daily_token_cap: 100000 } });
  });

  it('server-side validator is the same function', () => {
    expect(validateLimits({ defaults: { ...limits().defaults, stop_threshold_pct: 0 }, overrides: {} })).toHaveProperty('defaults.stop_threshold_pct');
  });

  it('limitStatus uses alert and stop thresholds', () => {
    expect(limitStatus(50, 100, 80, 100).status).toBe('ok');
    expect(limitStatus(80, 100, 80, 100).status).toBe('alert');
    expect(limitStatus(100, 100, 80, 100).status).toBe('stop');
  });
});

describe('mock data', () => {
  it('is deterministic and consistent', () => {
    const a = buildUsage('2026-11-01', '2026-11-07');
    const b = buildUsage('2026-11-01', '2026-11-07');
    expect(a).toEqual(b);
    expect(a.days).toHaveLength(7);
    const dayTokens = a.days.reduce((s, d) => s + CAPABILITIES.reduce((x, c) => x + d.tokens[c], 0), 0);
    expect(a.totals.tokens).toBe(dayTokens);
    expect(a.totals.credits_used).toBe(Math.round(dayTokens / 1000));
    expect(buildBilling().invoices).toHaveLength(5);
  });
});

describe('daily tokens chart', () => {
  it.each([[7], [30], [90]])('has one point per day across a %i-day range and spans the width', (n) => {
    const to = '2026-11-30';
    const from = new Date(Date.parse(`${to}T00:00:00Z`) - (n - 1) * 86_400_000).toISOString().slice(0, 10);
    const u = buildUsage(from, to);
    expect(u.days).toHaveLength(n);
    expect(new Set(u.days.map((d) => d.date)).size).toBe(n);
    const { container } = render(<TokensChart data={u.days} />);
    const paths = [...container.querySelectorAll('path.recharts-area-area')].map((p) => p.getAttribute('d') ?? '');
    expect(paths).toHaveLength(4);
    for (const d of paths) {
      const xs = [...d.matchAll(/[MC]?\s*(-?\d+(?:\.\d+)?),/g)].map((m) => Number(m[1]));
      expect(xs.length).toBeGreaterThanOrEqual(n);
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(400);
    }
  });
});

describe('AI Usage & Billing page', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('shows the Usage tab by default with KPIs, charts and the capability table', async () => {
    open();
    expect(await screen.findByRole('heading', { level: 1, name: 'AI Usage & Billing' })).toBeInTheDocument();
    expect(await screen.findByText('Credits used')).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /stacked area chart of daily tokens/i })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /bar chart of cost by capability/i })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: /stacked bar chart of runs per capability/i })).toBeInTheDocument();
    const table = await screen.findByRole('table');
    for (const name of ['Risk Analyst', 'Recovery Planner', 'What-if Simulator', 'Evidence Check']) {
      expect(within(table).getByText(name)).toBeInTheDocument();
    }
    expect(within(table).getByRole('columnheader', { name: 'Blocked runs' })).toBeInTheDocument();
  });

  it('refetches when the date range changes', async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${API}/admin/ai-usage`, ({ request }) => {
        const u = new URL(request.url);
        seen.push(`${u.searchParams.get('from')}..${u.searchParams.get('to')}`);
        return HttpResponse.json(buildUsage(u.searchParams.get('from')!, u.searchParams.get('to')!));
      }),
    );
    open();
    await screen.findByRole('img', { name: /stacked area chart/i });
    await userEvent.click(screen.getByRole('button', { name: '7 days' }));
    const r = presetRange('7d');
    await vi.waitFor(() => expect(seen).toContain(`${r.from}..${r.to}`));
  });

  it('custom range shows date inputs and flags an inverted range', async () => {
    open();
    await userEvent.click(await screen.findByRole('button', { name: 'Custom' }));
    const from = screen.getByLabelText('From date');
    await userEvent.clear(from);
    await userEvent.type(from, '2999-01-01');
    expect(await screen.findByText(/start date must not be after/i)).toBeInTheDocument();
  });

  it('shows the empty state when there is no usage', async () => {
    server.use(
      http.get(`${API}/admin/ai-usage`, ({ request }) => {
        const u = new URL(request.url);
        const base = buildUsage(u.searchParams.get('from')!, u.searchParams.get('to')!);
        return HttpResponse.json({ ...base, totals: { ...base.totals, runs: 0 } });
      }),
    );
    open();
    expect(await screen.findByText('No AI usage in this period')).toBeInTheDocument();
  });

  it('shows an error state with retry', async () => {
    server.use(
      http.get(`${API}/admin/ai-usage`, () =>
        HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom', details: {}, correlation_id: 'c1' } }, { status: 500 }),
      ),
    );
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(/boom|something went wrong/i);
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('switches tabs and keeps the tab in the URL', async () => {
    const { router } = open();
    await userEvent.click(await screen.findByRole('tab', { name: /credits & billing/i }));
    expect(router.state.location.search).toBe('?tab=billing');
    expect(await screen.findByText('Growth')).toBeInTheDocument();
    expect(await screen.findByRole('progressbar', { name: /credits used versus included/i })).toBeInTheDocument();
    expect(screen.getByText('Projected month-end spend')).toBeInTheDocument();
    expect(screen.getByText(/Overage rate/)).toBeInTheDocument();
    const invoices = await screen.findAllByRole('button', { name: /download invoice/i });
    expect(invoices.length).toBe(5);
    invoices.forEach((b) => expect(b).toBeDisabled());
    await userEvent.click(screen.getByRole('tab', { name: 'Limits' }));
    expect(router.state.location.search).toBe('?tab=limits');
    expect(await screen.findByLabelText('Daily token cap')).toBeInTheDocument();
  });

  it('right-aligns the number columns of the per-capability limits', async () => {
    await loginAs('admin');
    open('?tab=limits');
    const table = await screen.findByRole('table', { name: 'Per-capability overrides' });
    const headers = within(table).getAllByRole('columnheader').slice(1, -2);
    expect(headers.length).toBeGreaterThan(0);
    for (const th of headers) expect(th).toHaveClass('text-right');
  });

  it('opens straight on the tab named in the URL', async () => {
    open('?tab=limits');
    expect(await screen.findByLabelText('Daily token cap')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Limits' })).toHaveAttribute('aria-selected', 'true');
  });

  it('billing tooltip says mock on the disabled download', async () => {
    open('?tab=billing');
    const [btn] = await screen.findAllByRole('button', { name: /download invoice/i });
    await userEvent.hover(btn.parentElement as HTMLElement);
    expect((await screen.findAllByText('mock')).length).toBeGreaterThan(0);
  });
});

describe('Limits tab', () => {
  it('ADMIN can edit, sees validation errors, and saves with a toast', async () => {
    await loginAs('admin');
    open('?tab=limits');
    const daily = await screen.findByLabelText('Daily token cap');
    expect(daily).toBeEnabled();
    expect(daily).toHaveValue(400000);
    const row = screen.getByLabelText('What-if Simulator Daily token cap');
    expect(row).toHaveValue(100000);
    expect(screen.getAllByText('override').length).toBeGreaterThan(0);

    // invalid: alert >= stop
    const alert = screen.getByLabelText('Alert threshold');
    await userEvent.clear(alert);
    await userEvent.type(alert, '100');
    await userEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(await screen.findByText(/must be below the stop threshold/i)).toBeInTheDocument();

    // fix and save
    await userEvent.clear(alert);
    await userEvent.type(alert, '70');
    await userEvent.clear(daily);
    await userEvent.type(daily, '500000');
    await userEvent.click(screen.getByRole('button', { name: 'Save limits' }));
    expect(await screen.findByText('AI limits saved')).toBeInTheDocument();
    expect(await screen.findByLabelText('Daily token cap')).toHaveValue(500000);
  });

  it('flags a cap override as you type', async () => {
    await loginAs('admin');
    open('?tab=limits');
    const input = await screen.findByLabelText('Risk Analyst Monthly token cap');
    const before = screen.getAllByText('override').length;
    await userEvent.type(input, '1000000');
    expect(screen.getAllByText('override').length).toBe(before + 1);
  });

  it('non-ADMIN sees read-only values and no Save', async () => {
    await loginAs('manager');
    open('?tab=limits');
    expect(await screen.findByText(/only admins can change AI limits/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Daily token cap')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save limits' })).toBeNull();
    expect(screen.queryByLabelText('Risk Analyst Daily token cap')).toBeNull();
    expect(screen.getAllByText('override').length).toBeGreaterThan(0);
  });

  it('lists limits close to firing and marks the rest OK', async () => {
    server.use(
      http.get(`${API}/admin/ai-limits`, () =>
        HttpResponse.json(
          limits({
            current: {
              ...limits().current,
              risk_analyst: { daily_tokens: 340000, monthly_tokens: 1000, monthly_cost_inr: 10 },
              evidence_check: { daily_tokens: 100, monthly_tokens: 6000000, monthly_cost_inr: 10 },
            },
          }),
        ),
      ),
    );
    await loginAs('admin');
    open('?tab=limits');
    const list = await screen.findByRole('list', { name: /limits close to firing/i });
    expect(within(list).getByText('Risk Analyst')).toBeInTheDocument();
    expect(within(list).getByText(/Near limit 85%/)).toBeInTheDocument();
    expect(within(list).getByText(/At limit 100%/)).toBeInTheDocument();
  });

  it('says everything is fine when nothing is near a limit', async () => {
    server.use(http.get(`${API}/admin/ai-limits`, () => HttpResponse.json(limits())));
    await loginAs('admin');
    open('?tab=limits');
    expect(await screen.findByText(/all capabilities are within their limits/i)).toBeInTheDocument();
  });

  it('server rejects a bad PUT with field details and 403 for non-admins', async () => {
    await loginAs('admin');
    const { apiFetch } = await import('@/api/client');
    const bad = { ...toInput(toForm(limits())) };
    bad.defaults = { ...bad.defaults, alert_threshold_pct: 95, stop_threshold_pct: 90 };
    await expect(apiFetch('/admin/ai-limits', { method: 'PUT', body: JSON.stringify(bad) })).rejects.toMatchObject({
      status: 400,
      details: { defaults: { alert_threshold_pct: [expect.any(String)] } },
    });
    await loginAs('viewer');
    await expect(apiFetch('/admin/ai-limits', { method: 'PUT', body: JSON.stringify(toInput(toForm(limits()))) })).rejects.toMatchObject({ status: 403 });
  });
});
