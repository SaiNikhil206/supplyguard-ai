import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { Execution } from '@/api/types';
import { Badge } from '@/components/ui';
import { formatTime } from '@/features/approvals/format';
import { erpSyncOf } from './sync';

/** ERP sync state of an execution: green synced (with time), amber pending, red failed (with reason). */
export function SyncStatus({
  execution,
  showError = true,
}: {
  execution: Pick<Execution, 'status' | 'finished_at' | 'error'>;
  /** Hide the failure reason when the surrounding panel already shows it. */
  showError?: boolean;
}) {
  const s = erpSyncOf(execution);
  if (s.state === 'synced') {
    return (
      <Badge tone="success" data-testid="erp-sync" data-sync-state="synced">
        <CheckCircle2 aria-hidden="true" />
        Synced to ERP{s.synced_at ? ` at ${formatTime(s.synced_at)}` : ''}
      </Badge>
    );
  }
  if (s.state === 'failed') {
    return (
      <span className="inline-flex flex-wrap items-center gap-2" data-testid="erp-sync" data-sync-state="failed">
        <Badge tone="danger">
          <XCircle aria-hidden="true" />
          Sync failed
        </Badge>
        {showError && s.error && <span className="text-xs text-danger">{s.error}</span>}
      </span>
    );
  }
  return (
    <Badge tone="warning" data-testid="erp-sync" data-sync-state="pending">
      <Clock aria-hidden="true" />
      Pending sync
    </Badge>
  );
}
