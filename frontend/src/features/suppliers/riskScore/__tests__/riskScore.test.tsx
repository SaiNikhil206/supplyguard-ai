import { http, HttpResponse } from 'msw';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { ApiError } from '@/api/client';
import { server } from '@/mocks/server';
import { resetRiskScoreMock } from '@/mocks/handlers/riskScore';
import { RiskWeightsForm } from '@/features/admin/settings/RiskWeightsForm';
import { RiskScorePanel } from '../RiskScorePanel';
import { apiFetch } from '@/api/client';
import type { Paginated, Supplier } from '@/api/types';
import { getRiskScore, getRiskScoreHistory, getRiskWeights, putRiskWeights, validateWeights, FACTOR_KEYS } from '../api';

beforeEach(() => resetRiskScoreMock());

const panelRoutes = (id: string) => [{ path: '/', element: <RiskScorePanel supplierId={id} /> }];
const weightsRoutes = [{ path: '/', element: <RiskWeightsForm /> }];

async function setNumber(label: RegExp, value: string) {
  const el = await screen.findByLabelText(label);
  await userEvent.clear(el);
  await userEvent.type(el, value);
}

describe('RiskScorePanel', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('renders score, band, factor table, formula version and history', async () => {
    const { container } = renderWithProviders({ routes: panelRoutes('SUP-1008') });
    expect(await screen.findByTestId('risk-score-value')).toHaveTextContent(/^\d+$/);
    expect(screen.getByTestId('formula-version')).toHaveTextContent('rs-1');
    const table = screen.getByRole('list', { name: 'Risk score factors' });
    for (const name of ['Delivery performance', 'Disruption history', 'Single-source concentration', 'Geography', 'Quality']) {
      expect(within(table).getByText(name)).toBeInTheDocument();
    }
    expect(within(table).getByText(/^Weight 30%/)).toBeInTheDocument();
    expect(await screen.findByTestId('risk-sparkline')).toHaveAccessibleName(/Score history/);
    expect(screen.getByText('Single source')).toBeInTheDocument();
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });

  it('shows insufficient evidence instead of a number, with the missing inputs', async () => {
    const { container } = renderWithProviders({ routes: panelRoutes('SUP-1007') });
    const box = await screen.findByTestId('insufficient-evidence');
    expect(box).toHaveTextContent('Insufficient evidence');
    expect(within(box).getByText('average delay in days')).toBeInTheDocument();
    expect(screen.queryByTestId('risk-score-value')).toBeNull();
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });

  it('shows a calm error state for an unknown supplier', async () => {
    renderWithProviders({ routes: panelRoutes('SUP-9999') });
    expect(await screen.findByText(/not found/i)).toBeInTheDocument();
  });
});

describe('weights validation helper', () => {
  const ok = { DELIVERY_PERFORMANCE: '30', DISRUPTION_HISTORY: '20', SINGLE_SOURCE: '20', GEOGRAPHY: '15', QUALITY: '15' };
  it('accepts a sum of 100 and rejects others', () => {
    expect(validateWeights(ok, '60').ok).toBe(true);
    const bad = validateWeights({ ...ok, QUALITY: '20' }, '60');
    expect(bad.ok).toBe(false);
    expect(bad.errors.sum).toMatch(/100/);
    expect(validateWeights({ ...ok, QUALITY: '' }, '60').errors.QUALITY).toBeTruthy();
    expect(validateWeights(ok, '150').errors.evidence_coverage_threshold).toBeTruthy();
  });
});

describe('RiskWeightsForm', () => {
  it('admin edits with a live sum and saves with a toast', async () => {
    await loginAs('admin');
    renderWithProviders({ routes: weightsRoutes });
    await setNumber(/Quality weight/, '25');
    const save = screen.getByRole('button', { name: 'Save risk weights' });
    expect(screen.getByTestId('weights-sum')).toHaveTextContent('Total: 110 / 100');
    expect(screen.getByTestId('weights-sum')).toHaveTextContent('add up to 100');
    expect(save).toBeDisabled();
    await setNumber(/Geography weight/, '5');
    expect(screen.getByTestId('weights-sum')).toHaveTextContent('Total: 100 / 100');
    expect(save).toBeEnabled();
    await userEvent.click(save);
    expect(await screen.findByText('Risk weights saved')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(/Current version: rs-2/)).toBeInTheDocument());
  });

  it('procurement manager sees it read-only', async () => {
    await loginAs('manager');
    renderWithProviders({ routes: weightsRoutes });
    expect(await screen.findByText(/Read-only/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Quality weight/)).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Save risk weights' })).toBeNull();
  });

  it('viewer gets a 403 state', async () => {
    await loginAs('viewer');
    renderWithProviders({ routes: weightsRoutes });
    expect(await screen.findByText('You do not have access')).toBeInTheDocument();
  });

  it('has no axe violations', async () => {
    await loginAs('admin');
    const { container } = renderWithProviders({ routes: weightsRoutes });
    await screen.findByLabelText(/Quality weight/);
    expect((await axe(container, { rules: { 'color-contrast': { enabled: false } } })).violations).toEqual([]);
  });
});

describe('MSW contract', () => {
  const body = (weights: Record<string, number>) => ({ weights: weights as never, evidence_coverage_threshold: 60 });
  const w = { DELIVERY_PERFORMANCE: 30, DISRUPTION_HISTORY: 20, SINGLE_SOURCE: 20, GEOGRAPHY: 15, QUALITY: 15 };

  it('PUT with a bad sum is 400 VALIDATION_ERROR', async () => {
    await loginAs('admin');
    const e = await putRiskWeights(body({ ...w, QUALITY: 20 })).catch((x: unknown) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).status).toBe(400);
    expect((e as ApiError).code).toBe('VALIDATION_ERROR');
  });

  it('PUT as non-admin is 403, GET as viewer is 403', async () => {
    await loginAs('manager');
    const e = await putRiskWeights(body(w)).catch((x: unknown) => x);
    expect((e as ApiError).status).toBe(403);
    expect((await getRiskWeights()).weights.QUALITY).toBe(15);
    await loginAs('viewer');
    const g = await getRiskWeights().catch((x: unknown) => x);
    expect((g as ApiError).status).toBe(403);
  });

  it('scores are deterministic and weights sum to 100', async () => {
    await loginAs('admin');
    const a = await getRiskScore('SUP-1005');
    const b = await getRiskScore('SUP-1005');
    expect(a).toEqual(b);
    expect(a.factors.map((f) => f.key)).toEqual([...FACTOR_KEYS]);
    expect(a.factors.reduce((s, f) => s + f.weight, 0)).toBe(100);
  });
});

describe('spec B/C/E mock fidelity', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('history honours from/to and rejects invalid dates with 400', async () => {
    const all = await getRiskScoreHistory('SUP-1008');
    expect(all.count).toBe(12);
    const part = await getRiskScoreHistory('SUP-1008', { from: '2026-11-01', to: '2026-12-01' });
    expect(part.count).toBeGreaterThan(0);
    expect(part.count).toBeLessThan(12);
    expect(part.results.every((r) => r.computed_at >= '2026-11-01' && r.computed_at < '2026-12-01')).toBe(true);
    const bad = await getRiskScoreHistory('SUP-1008', { from: 'nope' }).catch((x: unknown) => x);
    expect((bad as ApiError).status).toBe(400);
    expect((bad as ApiError).code).toBe('VALIDATION_ERROR');
    const swapped = await getRiskScoreHistory('SUP-1008', { from: '2026-12-01', to: '2026-11-01' }).catch((x: unknown) => x);
    expect((swapped as ApiError).status).toBe(400);
  });

  it('scores without the inputs the backend has no source for, and always has 12 history rows', async () => {
    const r = await getRiskScore('SUP-1008');
    expect(r.missing_inputs).toEqual(['defect_ppm', 'port_dependency_pct']);
    expect(r.evidence_coverage_pct).toBe(85);
    // No POs: no single-source or delay data, so the score is hidden.
    const noPos = await getRiskScore('SUP-1012');
    expect(noPos.computed_at).not.toBeNull();
    expect(noPos.evidence_coverage_pct).toBe(50);
    expect(noPos.score).toBeNull();
    expect(noPos.band).toBeNull();
    expect((await getRiskScoreHistory('SUP-1012')).count).toBe(12);
  });

  it('hidden score has a null band, not the supplier risk level', async () => {
    const r = await getRiskScore('SUP-1007');
    expect(r.insufficient_evidence).toBe(true);
    expect(r.score).toBeNull();
    expect(r.band).toBeNull();
  });

  it('supplier list and detail carry the section E fields, with filters', async () => {
    const list = await apiFetch<Paginated<Supplier>>('/suppliers');
    for (const s of list.results) {
      expect(s).toHaveProperty('risk_score');
      expect(s).toHaveProperty('risk_band');
      expect(typeof s.risk_rising).toBe('boolean');
      expect(typeof s.single_source).toBe('boolean');
    }
    const single = await apiFetch<Paginated<Supplier>>('/suppliers?single_source=true');
    expect(single.count).toBeGreaterThan(0);
    expect(single.results.every((s) => s.single_source)).toBe(true);
    const rising = await apiFetch<Paginated<Supplier>>('/suppliers?risk_rising=true');
    expect(rising.results.every((s) => s.risk_rising)).toBe(true);
    const bad = await apiFetch('/suppliers?single_source=maybe').catch((x: unknown) => x);
    expect((bad as ApiError).status).toBe(400);
    const detail = await apiFetch<Supplier>('/suppliers/SUP-1008');
    expect(detail.single_source).toBe(true);
  });

  it('panel shows "Not yet scored" when a score has no factors', async () => {
    const scored = await getRiskScore('SUP-1008');
    server.use(
      http.get('*/api/v1/suppliers/:id/risk-score', () =>
        HttpResponse.json({ ...scored, score: null, band: null, computed_at: null, factors: [] }),
      ),
    );
    renderWithProviders({ routes: panelRoutes('SUP-1012') });
    expect(await screen.findByTestId('not-yet-scored')).toHaveTextContent('Not yet scored');
    expect(screen.queryByTestId('risk-score-value')).toBeNull();
  });
});
