import { http, HttpResponse, type HttpHandler } from 'msw';
import type { ErrorCode, RiskLevel } from '@/api/types';
import {
  FACTOR_KEYS,
  type FactorKey,
  type RiskFactor,
  type RiskScoreRow,
  type RiskWeightMap,
  type RiskWeights,
  type SupplierRiskScore,
} from '@/features/suppliers/riskScore/api';
import { suppliers, type MockUser } from '../fixtures';

/**
 * R-28 mocks: supplier risk score (FR-04). Score + history mirror `backend/apps/intelligence/risk_score.py` (N-18);
 * `/admin/risk-weights` (API_CONTRACT_CHANGES.md N) has no backend route yet.
 * Fully deterministic: every number is a pure function of (supplier, weights, formula version).
 */
const API = '*/api/v1';
const COMPUTED_AT = '2026-12-04T06:00:00Z';
const BAND_CUTS = { medium: 30, high: 60, critical: 80 }; // mirrors the mock tenant risk_thresholds

const defaultWeights = (): RiskWeights => ({
  weights: { DELIVERY_PERFORMANCE: 30, DISRUPTION_HISTORY: 20, SINGLE_SOURCE: 20, GEOGRAPHY: 15, QUALITY: 15 },
  evidence_coverage_threshold: 60,
  formula_version: 'rs-1',
});
let config = defaultWeights();
let formulaN = 1;

/** Reset mutable mock state (tests). */
export function resetRiskScoreMock() {
  config = defaultWeights();
  formulaN = 1;
}

/** Inputs each factor needs. A missing input is simply absent for that supplier. */
const REQUIRED: Record<FactorKey, string[]> = {
  DELIVERY_PERFORMANCE: ['on_time_delivery_pct', 'avg_delay_days'],
  DISRUPTION_HISTORY: ['disruptions_12m', 'max_severity_12m'],
  SINGLE_SOURCE: ['single_source_items', 'total_items'],
  GEOGRAPHY: ['country_risk_index', 'port_dependency_pct'],
  QUALITY: ['quality_pass_pct', 'defect_ppm'],
};

/** The backend has no data source for these, for any supplier. */
const NO_SOURCE = ['port_dependency_pct', 'defect_ppm'];

/** Further inputs a supplier has no data for. SUP-1007 is the low-coverage demo supplier. */
const MISSING: Record<string, string[]> = {
  'SUP-1007': ['avg_delay_days', 'single_source_items', 'total_items'],
  'SUP-1011': ['avg_delay_days'],
};

const COUNTRY_RISK: Record<string, number> = { IN: 35, CN: 55, DE: 12, TW: 60, VN: 45, NG: 72, JP: 15, MX: 40, BD: 58 };
const SEVERITY_PTS: Record<RiskLevel, number> = { LOW: 20, MEDIUM: 45, HIGH: 75, CRITICAL: 95 };
const DISRUPTIONS: Record<RiskLevel, number> = { LOW: 0, MEDIUM: 1, HIGH: 3, CRITICAL: 5 };
const FORMULA_VERSION = 'rs-1';
const isHigh = (b: RiskLevel) => b === 'HIGH' || b === 'CRITICAL';
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function bandFor(score: number): RiskLevel {
  return score >= BAND_CUTS.critical ? 'CRITICAL' : score >= BAND_CUTS.high ? 'HIGH' : score >= BAND_CUTS.medium ? 'MEDIUM' : 'LOW';
}

function rawInputs(id: string): Record<string, number> {
  const s = suppliers.find((x) => x.id === id)!;
  const h = hash(id);
  const total = 6 + (h % 5);
  const single = s.risk_level === 'LOW' ? h % 2 : 1 + (h % 3);
  const disruptions = DISRUPTIONS[s.risk_level] + (h % 2);
  return {
    on_time_delivery_pct: s.on_time_delivery_pct,
    avg_delay_days: Math.round((100 - s.on_time_delivery_pct) / 3 + (h % 3)),
    disruptions_12m: disruptions,
    max_severity_12m: disruptions ? SEVERITY_PTS[s.risk_level] : 0,
    single_source_items: single,
    total_items: total,
    country_risk_index: COUNTRY_RISK[s.country],
    quality_pass_pct: 100 - (hash(id + 'q') % 12) - (s.risk_level === 'CRITICAL' ? 8 : 0),
  };
}

function factorValue(key: FactorKey, i: Record<string, number>, has: (n: string) => boolean): number | null {
  if (REQUIRED[key].every((n) => !has(n))) return null;
  switch (key) {
    case 'DELIVERY_PERFORMANCE':
      return has('on_time_delivery_pct')
        ? (100 - i.on_time_delivery_pct) * 3 + (has('avg_delay_days') ? i.avg_delay_days * 2 : 0)
        : i.avg_delay_days * 8;
    case 'DISRUPTION_HISTORY':
      return (has('disruptions_12m') ? i.disruptions_12m * 12 : 0) + (has('max_severity_12m') ? i.max_severity_12m * 0.4 : 20);
    case 'SINGLE_SOURCE':
      return has('single_source_items') && has('total_items') ? (i.single_source_items / i.total_items) * 160 : null;
    case 'GEOGRAPHY':
      return (has('country_risk_index') ? i.country_risk_index : 50) * 0.8 + (has('port_dependency_pct') ? i.port_dependency_pct * 0.2 : 10);
    case 'QUALITY':
      return has('quality_pass_pct') ? (100 - i.quality_pass_pct) * 5 : 0;
  }
}

export function buildRiskScore(id: string, atShift = 0): SupplierRiskScore {
  const inputs = rawInputs(id);
  const missing = new Set([...NO_SOURCE, ...(MISSING[id] ?? [])]);
  if (inputs.country_risk_index === undefined) missing.add('country_risk_index');
  // Backend: single-source data needs OPEN PO lines and a risk case with alternate-supplier data;
  // the average delay needs shipments, so it needs POs.
  const openPos = suppliers.find((x) => x.id === id)!.open_po_count;
  if (openPos === 0 || inputs.disruptions_12m === 0) {
    missing.add('single_source_items');
    missing.add('total_items');
  }
  if (openPos === 0) missing.add('avg_delay_days');
  const has = (n: string) => !missing.has(n);
  const w = config.weights;

  const base = FACTOR_KEYS.map((key) => {
    const req = REQUIRED[key];
    const miss = req.filter((n) => !has(n));
    const value = factorValue(key, inputs, has);
    const shown: Record<string, number | null> = {};
    for (const n of req) shown[n] = has(n) ? inputs[n] : null;
    return {
      key,
      value: value === null ? null : clamp(value + atShift),
      weight: w[key],
      inputs: shown,
      evidence_coverage_pct: Math.round(((req.length - miss.length) / req.length) * 100),
      missing_inputs: miss,
    };
  });

  // Weights of factors without data are renormalised over the rest.
  const liveW = base.filter((f) => f.value !== null).reduce((a, f) => a + f.weight, 0);
  const factors: RiskFactor[] = base.map((f) => ({
    ...f,
    contribution: f.value === null || liveW === 0 ? 0 : Math.round(((f.value * f.weight) / liveW) * 10) / 10,
  }));
  const coverage = Math.round(factors.reduce((a, f) => a + (f.evidence_coverage_pct * f.weight) / 100, 0));
  const scoreNum = clamp(factors.reduce((a, f) => a + f.contribution, 0));
  const noData = liveW === 0;
  const insufficient = coverage < config.evidence_coverage_threshold;
  const hidden = noData || insufficient;

  const s = suppliers.find((x) => x.id === id)!;
  const delta = Math.round(3 + (hash(id) % 14) * (s.risk_level === 'LOW' ? -0.4 : 1));
  return {
    supplier_id: id,
    score: hidden ? null : scoreNum,
    band: hidden ? null : bandFor(scoreNum),
    computed_at: COMPUTED_AT,
    factors,
    missing_factors: factors.filter((f) => f.value === null).map((f) => f.key),
    evidence_coverage_pct: coverage,
    missing_inputs: [...new Set(factors.flatMap((f) => f.missing_inputs))].sort(),
    formula_version: FORMULA_VERSION,
    insufficient_evidence: insufficient,
    delta_30d: hidden ? null : delta,
    // Like the backend: a big rise, or a band that crossed into HIGH / CRITICAL.
    rising: !hidden && (delta >= 15 || (isHigh(bandFor(scoreNum)) && !isHigh(bandFor(scoreNum - delta)))),
    single_source_items: missing.has('single_source_items')
      ? []
      : Array.from({ length: inputs.single_source_items }, (_, n) => ({
          item_id: `ITM-${id.slice(4)}${n}`,
          item_name: `${s.category} part ${n + 1}`,
          alternate_count: 0,
        })),
  };
}

/** 12 weekly rows, newest first. Older rows drift deterministically; insufficient-evidence suppliers have null scores. */
/** FR-04/05/06 additive supplier fields (section E). */
export function riskFields(id: string) {
  const r = buildRiskScore(id);
  return {
    risk_score: r.score,
    risk_band: r.band,
    risk_rising: r.rising,
    single_source: r.single_source_items.some((i) => i.alternate_count === 0),
  };
}

const dateBound = (raw: string | null): number | null =>
  raw ? Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00Z` : raw) : null;

function buildHistory(id: string): RiskScoreRow[] {
  return Array.from({ length: 12 }, (_, n) => {
    const shift = n === 0 ? 0 : -Math.round(n * 1.2) + ((hash(id + n) % 5) - 2);
    const row = buildRiskScore(id, shift);
    const d = new Date(Date.parse(COMPUTED_AT) - n * 7 * 86_400_000);
    return { computed_at: d.toISOString().replace('.000Z', 'Z'), score: row.score, band: row.band, factors: row.factors };
  });
}

type Resolver = (ctx: {
  request: Request;
  params: Record<string, string | readonly string[] | undefined>;
}) => Response | Promise<Response>;
interface Ctx {
  request: Request;
  params: Record<string, string | readonly string[] | undefined>;
  user: MockUser;
  url: URL;
}
interface Deps {
  /** The shared Bearer-token wrapper from handlers.ts (passed in to avoid a circular import). */
  protectedRoute: (fn: (ctx: Ctx) => Response | Promise<Response>) => Resolver;
  errorResponse: (
    status: number,
    code: ErrorCode,
    message: string,
    request: Request,
    details?: Record<string, unknown>,
  ) => Response;
}

export function createRiskScoreHandlers({ protectedRoute, errorResponse }: Deps): HttpHandler[] {
  const knownId = (ctx: Ctx) => {
    const id = String(ctx.params.id);
    return suppliers.some((s) => s.id === id) ? id : null;
  };
  return [
    http.get(
      `${API}/suppliers/:id/risk-score`,
      protectedRoute((ctx) => {
        const id = knownId(ctx);
        return id ? HttpResponse.json(buildRiskScore(id)) : errorResponse(404, 'NOT_FOUND', 'Supplier not found.', ctx.request);
      }),
    ),
    http.get(
      `${API}/suppliers/:id/risk-score/history`,
      protectedRoute((ctx) => {
        const id = knownId(ctx);
        if (!id) return errorResponse(404, 'NOT_FOUND', 'Supplier not found.', ctx.request);
        const fromRaw = ctx.url.searchParams.get('from');
        const toRaw = ctx.url.searchParams.get('to');
        const from = dateBound(fromRaw);
        const to = dateBound(toRaw);
        const details: Record<string, string[]> = {};
        if (from !== null && Number.isNaN(from)) details.from = ['Enter a valid date.'];
        if (to !== null && Number.isNaN(to)) details.to = ['Enter a valid date.'];
        if (!details.from && !details.to && from !== null && to !== null && from > to) details.from = ['"from" must not be after "to".'];
        if (Object.keys(details).length) return errorResponse(400, 'VALIDATION_ERROR', 'Invalid date range.', ctx.request, details);
        // `from` inclusive, `to` exclusive (same convention as the other list mocks); newest first.
        const rows = buildHistory(id).filter((r) => {
          const t = Date.parse(r.computed_at);
          return (from === null || t >= from) && (to === null || t < to);
        });
        const page = Math.max(1, Number(ctx.url.searchParams.get('page')) || 1);
        const size = Math.min(100, Math.max(1, Number(ctx.url.searchParams.get('page_size')) || 25));
        const slice = rows.slice((page - 1) * size, page * size);
        return HttpResponse.json({
          count: rows.length,
          next: page * size < rows.length ? `${ctx.url.origin}${ctx.url.pathname}?page=${page + 1}` : null,
          previous: page > 1 ? `${ctx.url.origin}${ctx.url.pathname}?page=${page - 1}` : null,
          results: slice,
        });
      }),
    ),
    http.get(
      `${API}/admin/risk-weights`,
      protectedRoute((ctx) => {
        if (ctx.user.role !== 'ADMIN' && ctx.user.role !== 'PROCUREMENT_MANAGER') {
          return errorResponse(403, 'FORBIDDEN', 'Permission denied.', ctx.request);
        }
        return HttpResponse.json(config);
      }),
    ),
    http.put(
      `${API}/admin/risk-weights`,
      protectedRoute(async (ctx) => {
        if (ctx.user.role !== 'ADMIN') return errorResponse(403, 'FORBIDDEN', 'Only admins can change risk weights.', ctx.request);
        const body = (await ctx.request.json().catch(() => ({}))) as Partial<RiskWeights>;
        const details: Record<string, string[]> = {};
        const incoming = (body.weights ?? {}) as Partial<RiskWeightMap>;
        let sum = 0;
        for (const k of FACTOR_KEYS) {
          const v = incoming[k];
          if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100) details[`weights.${k}`] = ['Must be a number between 0 and 100.'];
          else sum += v;
        }
        for (const k of Object.keys(incoming)) {
          if (!(FACTOR_KEYS as readonly string[]).includes(k)) details[`weights.${k}`] = ['Unknown factor.'];
        }
        if (Object.keys(details).length === 0 && sum !== 100) details.weights = [`Weights must sum to 100 (got ${sum}).`];
        const t = body.evidence_coverage_threshold;
        if (t !== undefined && (typeof t !== 'number' || t < 0 || t > 100)) {
          details.evidence_coverage_threshold = ['Must be between 0 and 100.'];
        }
        if (Object.keys(details).length) return errorResponse(400, 'VALIDATION_ERROR', 'Invalid risk weights.', ctx.request, details);
        formulaN += 1; // new weights stamp a new formula version on later scores
        config = {
          weights: incoming as RiskWeightMap,
          evidence_coverage_threshold: t ?? config.evidence_coverage_threshold,
          formula_version: `rs-${formulaN}`,
        };
        return HttpResponse.json(config);
      }),
    ),
  ];
}
