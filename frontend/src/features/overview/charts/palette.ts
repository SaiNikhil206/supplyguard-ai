import type { RiskLevel, Severity } from '@/api/types';

/** Severity marks. Always drawn next to a text label. */
export const SEVERITY_FILL: Record<Severity | RiskLevel, string> = {
  CRITICAL: 'hsl(var(--danger-fill))',
  HIGH: 'hsl(var(--high-fill))',
  MEDIUM: 'hsl(var(--warning-fill))',
  LOW: 'hsl(var(--success-fill))',
};
