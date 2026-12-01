import type { RiskCaseState, RiskLevel, Severity } from '@/api/types';

/** Mid-tone hues that read on both light and dark cards. */
export const SEVERITY_COLOR: Record<Severity | RiskLevel, string> = {
  CRITICAL: '#f43f5e',
  HIGH: '#f97316',
  MEDIUM: '#f59e0b',
  LOW: '#10b981',
};

export const STATE_COLOR: Record<RiskCaseState, string> = {
  RECEIVED: '#94a3b8',
  ANALYZING: '#0ea5e9',
  RECOMMENDATION_READY: '#6366f1',
  PENDING_APPROVAL: '#8b5cf6',
  APPROVED: '#a855f7',
  EXECUTING: '#f59e0b',
  RECOVERED: '#10b981',
  EXECUTION_FAILED: '#f43f5e',
  REJECTED: '#fb7185',
  CLOSED: '#64748b',
};

export const hsl = (name: string) => `hsl(var(--${name}))`;
export const axisTick = { fill: hsl('muted-text'), fontSize: 12 };
export const PRIMARY = 'hsl(var(--primary))';
export const CATEGORY_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#94a3b8'];
