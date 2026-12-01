import type { Execution } from '@/api/types';

export type ErpSyncState = 'synced' | 'pending' | 'failed';

export interface ErpSync {
  state: ErpSyncState;
  synced_at?: string | null;
  error?: string | null;
}

/**
 * Derived from existing Execution fields (CONTRACTS section 4): SUCCEEDED = written to the ERP at
 * finished_at, FAILED = sync failed with `error`, PENDING/RUNNING = pending. No new API field needed.
 */
export function erpSyncOf(e: Pick<Execution, 'status' | 'finished_at' | 'error'>): ErpSync {
  if (e.status === 'SUCCEEDED') return { state: 'synced', synced_at: e.finished_at };
  if (e.status === 'FAILED') return { state: 'failed', error: e.error };
  return { state: 'pending' };
}
