import type { RiskCaseState, RiskLevel, Severity } from '@/api/types';

/** Semantic severity hues (the only chart colours that mean "danger"): red / orange / amber / green. Mid-tones that read on light and dark cards. */
export const SEVERITY_COLOR: Record<Severity | RiskLevel, string> = {
  CRITICAL: '#e11d48',
  HIGH: '#f97316',
  MEDIUM: '#f59e0b',
  LOW: '#10b981',
};

/** Status pipeline: in-flight steps climb one blue ramp; only outcomes use semantic colour (green recovered, amber executing, red failed); closed/rejected are slate. */
export const STATE_COLOR: Record<RiskCaseState, string> = {
  RECEIVED: '#94a3b8',
  ANALYZING: '#8fb0e8',
  RECOMMENDATION_READY: '#5b8ade',
  PENDING_APPROVAL: '#3a6fcf',
  APPROVED: '#0F52BA',
  EXECUTING: '#f59e0b',
  RECOVERED: '#10b981',
  EXECUTION_FAILED: '#e11d48',
  REJECTED: '#64748b',
  CLOSED: '#cbd5e1',
};

export const hsl = (name: string) => `hsl(var(--${name}))`;
export const axisTick = { fill: hsl('muted-text'), fontSize: 12 };
export const PRIMARY = 'hsl(var(--primary))';
/** Non-semantic multi-series: ONE blue family in shades, then slate. Never a rainbow. */
export const CATEGORY_COLORS = ['#0F52BA', '#5b8ade', '#8fb0e8', '#94a3b8', '#64748b', '#cbd5e1'];
