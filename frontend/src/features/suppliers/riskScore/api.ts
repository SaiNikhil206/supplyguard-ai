import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/api/client';
import { qs } from '@/api/endpoints';
import type { Paginated, RiskLevel } from '@/api/types';

/**
 * R-28 (FR-04) supplier risk score. PROPOSED contract: API_CONTRACT_CHANGES.md sections B, C, N.
 * Deterministic (no LLM): same inputs, weights and formula version give the same score.
 */
export const FACTOR_KEYS = [
  'DELIVERY_PERFORMANCE',
  'DISRUPTION_HISTORY',
  'SINGLE_SOURCE',
  'GEOGRAPHY',
  'QUALITY',
] as const;
export type FactorKey = (typeof FACTOR_KEYS)[number];

export const FACTOR_LABEL: Record<FactorKey, string> = {
  DELIVERY_PERFORMANCE: 'Delivery performance',
  DISRUPTION_HISTORY: 'Disruption history',
  SINGLE_SOURCE: 'Single-source concentration',
  GEOGRAPHY: 'Geography',
  QUALITY: 'Quality',
};

export interface RiskFactor {
  key: FactorKey;
  value: number | null; // 0-100, null = no data
  weight: number; // tenant weight, all five sum to 100
  contribution: number; // points added to the score (after renormalisation)
  inputs: Record<string, number | string | null>;
  evidence_coverage_pct: number; // 0-100
  missing_inputs: string[];
}

export interface SingleSourceItem {
  item_id: string;
  item_name: string;
  alternate_count: number; // 0 = single source
}

export interface SupplierRiskScore {
  supplier_id: string;
  score: number | null;
  /** null when the score is hidden (insufficient evidence) or the supplier was never computed. */
  band: RiskLevel | null;
  /** null when never computed. */
  computed_at: string | null;
  factors: RiskFactor[];
  missing_factors: FactorKey[];
  evidence_coverage_pct: number;
  missing_inputs: string[];
  formula_version: string;
  insufficient_evidence: boolean;
  delta_30d: number | null;
  rising: boolean;
  single_source_items: SingleSourceItem[];
}

export interface RiskScoreRow {
  computed_at: string;
  score: number | null;
  band: RiskLevel | null;
  factors: RiskFactor[];
}

export type RiskWeightMap = Record<FactorKey, number>;

/** Section N body (PUT) and response (GET/PUT). */
export interface RiskWeights {
  weights: RiskWeightMap;
  evidence_coverage_threshold: number;
  formula_version?: string;
}

export const riskKeys = {
  score: (id: string) => ['supplier', id, 'risk-score'] as const,
  history: (id: string) => ['supplier', id, 'risk-score', 'history'] as const,
  weights: ['admin', 'risk-weights'] as const,
};

export const getRiskScore = (id: string) =>
  apiFetch<SupplierRiskScore>(`/suppliers/${encodeURIComponent(id)}/risk-score`);

export const getRiskScoreHistory = (id: string, range: { from?: string; to?: string } = {}) =>
  apiFetch<Paginated<RiskScoreRow>>(`/suppliers/${encodeURIComponent(id)}/risk-score/history${qs(range)}`);

export const getRiskWeights = () => apiFetch<RiskWeights>('/admin/risk-weights');

export const putRiskWeights = (body: RiskWeights) =>
  apiFetch<RiskWeights>('/admin/risk-weights', { method: 'PUT', body: JSON.stringify(body) });

export const useRiskScore = (id: string | undefined) =>
  useQuery({ queryKey: riskKeys.score(id ?? ''), queryFn: () => getRiskScore(id as string), enabled: !!id });

export const useRiskScoreHistory = (id: string | undefined) =>
  useQuery({
    queryKey: riskKeys.history(id ?? ''),
    queryFn: () => getRiskScoreHistory(id as string),
    enabled: !!id,
    select: (p) => p.results,
  });

export const useRiskWeights = (enabled = true) =>
  useQuery({ queryKey: riskKeys.weights, queryFn: getRiskWeights, enabled, retry: false });

export function useSaveRiskWeights() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: putRiskWeights,
    onSuccess: (data) => {
      qc.setQueryData(riskKeys.weights, data);
      void qc.invalidateQueries({ queryKey: ['supplier'] });
    },
  });
}

/** Weights must be integers 0-100 summing to exactly 100 (section N). Returns an error per field, plus a sum error. */
export function validateWeights(
  raw: Record<FactorKey, string>,
  threshold: string,
): { errors: Record<string, string>; sum: number; ok: boolean } {
  const errors: Record<string, string> = {};
  let sum = 0;
  for (const k of FACTOR_KEYS) {
    const s = raw[k].trim();
    const n = Number(s);
    if (s === '' || !Number.isFinite(n)) errors[k] = 'Enter a number.';
    else if (n < 0 || n > 100) errors[k] = 'Must be between 0 and 100.';
    else {
      sum += n;
    }
  }
  if (Object.keys(errors).length === 0 && sum !== 100) errors.sum = `Weights must add up to 100 (now ${sum}).`;
  const t = Number(threshold);
  if (threshold.trim() === '' || !Number.isFinite(t) || t < 0 || t > 100) {
    errors.evidence_coverage_threshold = 'Enter a number between 0 and 100.';
  }
  return { errors, sum, ok: Object.keys(errors).length === 0 };
}
