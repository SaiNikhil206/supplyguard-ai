import type { Supplier } from '@/api/types';

const LEVEL_RANK: Record<Supplier['risk_level'], number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

/** Highest risk first: level, then score, then name. */
export const byRisk = (suppliers: Supplier[]): Supplier[] =>
  [...suppliers].sort(
    (a, b) =>
      LEVEL_RANK[b.risk_level] - LEVEL_RANK[a.risk_level] ||
      (b.risk_score ?? 0) - (a.risk_score ?? 0) ||
      a.name.localeCompare(b.name),
  );
