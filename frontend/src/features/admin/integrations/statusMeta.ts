import type { ConnectionStatus } from '@/api/admin/integrations';

export const STATUS_META: Record<ConnectionStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' }> = {
  UP: { label: 'Up', tone: 'success' },
  DEGRADED: { label: 'Degraded', tone: 'warning' },
  DOWN: { label: 'Down', tone: 'danger' },
  FALLBACK: { label: 'Fallback', tone: 'info' },
};
