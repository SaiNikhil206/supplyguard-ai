import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/mocks/server';
import { renderWithProviders } from '@/test/renderWithProviders';
import { loginAs } from '@/test/loginAs';
import { supplierDetail } from '@/mocks/fixtures';
import { eventTypeLabel } from '@/lib/caseText';
import type { RiskScoreRow, SupplierRiskScore } from '@/features/suppliers/riskScore/api';

describe('SupplierDetail page', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('formats event types in words', () => {
    expect(eventTypeLabel('FACTORY_OUTAGE')).toBe('Factory outage');
  });

  it('shows header and KPIs', async () => {
    const detail = supplierDetail('SUP-1008')!;
    renderWithProviders({ path: '/suppliers/SUP-1008' });

    expect(await screen.findByRole('heading', { level: 1, name: detail.name })).toBeInTheDocument();
    expect(screen.getByText('SUP-1008')).toBeInTheDocument();
    expect(screen.getByText(detail.category)).toBeInTheDocument();
    expect(screen.getByText('India')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    // Section E (R-28) fills risk_score, so the meter shows the computed score.
    expect(await screen.findByRole('meter', { name: 'Risk score' })).toHaveAttribute('aria-valuenow');
    expect(screen.getByRole('link', { name: detail.contact_email })).toHaveAttribute(
      'href',
      `mailto:${detail.contact_email}`,
    );

    for (const label of [
      'On-time delivery',
      'Quality pass',
      'Avg lead time',
      'Open PO value',
      'Disruptions (12 months)',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(`${detail.kpis.on_time_delivery_pct}%`)).toBeInTheDocument();
    expect(screen.getByText('Not available')).toBeInTheDocument(); // quality pass
    expect(screen.getByText(`${detail.kpis.avg_lead_time_days} days`)).toBeInTheDocument();
  });

  it('lists disruption history with a case link', async () => {
    const detail = supplierDetail('SUP-1008')!;
    expect(detail.disruption_history.length).toBeGreaterThan(0);
    const first = detail.disruption_history[0];
    renderWithProviders({ path: '/suppliers/SUP-1008' });

    const list = await screen.findByRole('list', { name: 'Disruption history' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(detail.disruption_history.length);
    expect(within(items[0]).getByText('Factory outage')).toBeInTheDocument();
    expect(within(items[0]).getByText(first.description)).toBeInTheDocument();
    expect(within(items[0]).getByText('High')).toBeInTheDocument();
    const link = within(items[0]).getByRole('link', { name: `View case ${first.risk_case_id}` });
    expect(link).toHaveAttribute('href', `/risk?case=${first.risk_case_id}`);
  });

  it('shows "No case" and sorts newest first', async () => {
    const detail = supplierDetail('SUP-1008')!;
    server.use(
      http.get('*/api/v1/suppliers/:id', () =>
        HttpResponse.json({
          ...detail,
          disruption_history: [
            { event_id: 'E1', event_type: 'QUALITY_HOLD', severity: 'LOW', event_time: '2026-01-01T00:00:00Z', description: 'older', risk_case_id: null },
            { event_id: 'E2', event_type: 'SHIPMENT_DELAY', severity: 'MEDIUM', event_time: '2026-06-01T00:00:00Z', description: 'newer', risk_case_id: null },
          ],
        }),
      ),
    );
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    const items = within(await screen.findByRole('list', { name: 'Disruption history' })).getAllByRole('listitem');
    expect(within(items[0]).getByText('newer')).toBeInTheDocument();
    expect(within(items[1]).getByText('older')).toBeInTheDocument();
    expect(within(items[0]).getByText('No case')).toBeInTheDocument();
  });

  it('shows empty state when no history', async () => {
    const detail = supplierDetail('SUP-1001')!;
    server.use(
      http.get('*/api/v1/suppliers/:id', () => HttpResponse.json({ ...detail, disruption_history: [] })),
    );
    renderWithProviders({ path: '/suppliers/SUP-1001' });
    expect(await screen.findByText('No disruptions recorded')).toBeInTheDocument();
  });

  it('shows Supplier not found for unknown id', async () => {
    renderWithProviders({ path: '/suppliers/SUP-9999' });
    expect(await screen.findByRole('heading', { name: 'Supplier not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to suppliers/ })).toHaveAttribute('href', '/suppliers');
  });

  it('shows error with retry and correlation id on 500', async () => {
    server.use(
      http.get('*/api/v1/suppliers/:id', () =>
        HttpResponse.json(
          { error: { code: 'DOWNSTREAM_ERROR', message: 'Boom', details: {}, correlation_id: 'cid-123' } },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Boom')).toBeInTheDocument();
    expect(within(alert).getByText(/cid-123/)).toBeInTheDocument();
    expect(within(alert).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('breadcrumb links back to the supplier list', async () => {
    const { router } = renderWithProviders({ path: '/suppliers/SUP-1008' });
    await screen.findByRole('heading', { level: 1, name: supplierDetail('SUP-1008')!.name });
    const nav = screen.getByRole('navigation', { name: 'Location' });
    const link = within(nav).getByRole('link', { name: 'Suppliers' });
    expect(link).toHaveAttribute('href', '/suppliers');
    expect(within(nav).getByText(supplierDetail('SUP-1008')!.name)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument();
    await userEvent.click(link);
    expect(router.state.location.pathname).toBe('/suppliers');
  });
});

// The normal case on the real backend: a stored rating, no calculated score.
const unscored = (extra: Partial<SupplierRiskScore> = {}): SupplierRiskScore => ({
  supplier_id: 'SUP-1008',
  score: null,
  band: null,
  computed_at: '2026-12-02T10:00:00Z',
  factors: [
    { key: 'QUALITY', value: 20, weight: 15, contribution: 20, inputs: {}, evidence_coverage_pct: 50, missing_inputs: ['defect_ppm'] },
  ],
  missing_factors: [],
  evidence_coverage_pct: 40,
  missing_inputs: ['defect_ppm', 'port_dependency_pct'],
  formula_version: 'rs-1',
  insufficient_evidence: true,
  delta_30d: null,
  rising: false,
  single_source_items: [],
  ...extra,
});
const scoreRow = (score: number | null, computed_at = '2026-12-02T10:00:00Z'): RiskScoreRow => ({ computed_at, score, band: null, factors: [] });
const serve = (score: SupplierRiskScore, rows: RiskScoreRow[]) =>
  server.use(
    http.get('*/suppliers/:id/risk-score', () => HttpResponse.json(score)),
    http.get('*/suppliers/:id/risk-score/history', () =>
      HttpResponse.json({ count: rows.length, next: null, previous: null, results: rows }),
    ),
  );

describe('SupplierDetail with real data shapes', () => {
  beforeEach(async () => {
    await loginAs('admin');
  });

  it('says rating and missing score apart, with readable input names', async () => {
    serve(unscored(), [scoreRow(null), scoreRow(null, '2026-11-25T10:00:00Z')]);
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    const note = await screen.findByTestId('insufficient-evidence');
    expect(note).toHaveTextContent('Rated Critical in the supplier data. No calculated score yet, because only 40%');
    expect(within(note).getByText('defect rate')).toBeInTheDocument();
    expect(within(note).getByText('port dependency')).toBeInTheDocument();
    expect(screen.queryByRole('meter', { name: 'Risk score' })).not.toBeInTheDocument();
    expect(screen.queryByText(/points$/)).not.toBeInTheDocument();
    expect(screen.queryByText('Score history')).not.toBeInTheDocument(); // no heading without content
    expect(screen.getByRole('progressbar', { name: 'Evidence coverage' })).toBeInTheDocument();
  });

  it('writes one history entry as a sentence', async () => {
    serve(unscored(), [scoreRow(64)]);
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    expect(await screen.findByText('Only one score so far: 64 on 2 Dec 2026.')).toBeInTheDocument();
    expect(screen.queryByTestId('risk-sparkline')).not.toBeInTheDocument();
  });

  it('shows a USD supplier with a long name, on hold, without disruptions', async () => {
    const name = 'Sri Venkateswara Precision Components and Castings Pvt Ltd X';
    const detail = supplierDetail('SUP-1008')!;
    server.use(
      http.get('*/api/v1/suppliers/:id', () =>
        HttpResponse.json({
          ...detail,
          name,
          status: 'ON_HOLD',
          contact_email: '',
          disruption_history: [],
          kpis: { ...detail.kpis, avg_lead_time_days: 1, open_po_value: { amount: '96500.00', currency: 'USD' } },
        }),
      ),
    );
    serve(unscored({ factors: [], computed_at: null }), []);
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    expect(await screen.findByRole('heading', { level: 1, name })).toBeInTheDocument();
    expect(screen.getByText('On hold')).toBeInTheDocument();
    expect(screen.getByText('1 day')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Supplier performance' })).getByText(/\$96,500/)).toBeInTheDocument();
    expect(screen.getByText('No contact email on file')).toBeInTheDocument();
    expect(screen.getByText('No disruptions recorded')).toBeInTheDocument();
    expect(await screen.findByTestId('not-yet-scored')).toHaveTextContent('Rated Critical in the supplier data');
  });

  it('shows how far the case of a disruption is', async () => {
    renderWithProviders({ path: '/suppliers/SUP-1008' });
    const list = await screen.findByRole('list', { name: 'Disruption history' });
    expect(await within(list).findByText('Pending approval')).toBeInTheDocument();
  });
});

