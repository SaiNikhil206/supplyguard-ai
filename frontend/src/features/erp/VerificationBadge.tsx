import { useId, useState } from 'react';
import { AlertTriangle, ChevronDown, Clock, ShieldCheck } from 'lucide-react';
import type { Execution } from '@/api/types';
import { Badge } from '@/components/ui';
import { formatTime } from '@/features/approvals/format';
import { VERIFICATION_META } from './verification';

const ICON = { VERIFIED: ShieldCheck, MISMATCH: AlertTriangle, PENDING: Clock } as const;

/**
 * Write-back verification of an execution (FR-21, contract change K). Comes after the ERP sync
 * (SyncStatus), so nothing shows until the write succeeded. MISMATCH expands to expected vs actual per field.
 */
export function VerificationBadge({
  execution,
}: {
  execution: Pick<Execution, 'status' | 'verification_status' | 'verified_at' | 'mismatch_details'>;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const status = execution.verification_status;
  if (!status || execution.status !== 'SUCCEEDED') return null;
  const meta = VERIFICATION_META[status];
  const Icon = ICON[status];
  const details = status === 'MISMATCH' ? (execution.mismatch_details ?? []) : [];

  return (
    <div className="space-y-2" data-testid="erp-verification" data-verification-status={status}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={meta.tone}>
          <Icon aria-hidden="true" />
          {meta.label}
          {status === 'VERIFIED' && execution.verified_at ? ` at ${formatTime(execution.verified_at)}` : ''}
        </Badge>
        {status === 'MISMATCH' && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex min-h-6 items-center gap-1 rounded px-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {open ? 'Hide mismatch details' : 'Show mismatch details'}
            <ChevronDown aria-hidden="true" className={`h-3.5 w-3.5 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {status === 'MISMATCH' && (
        <div id={panelId} hidden={!open}>
          <table className="w-full max-w-md text-left text-xs">
            <caption className="sr-only">Expected versus actual values read back from the ERP</caption>
            <thead>
              <tr className="text-muted">
                <th scope="col" className="py-1 pr-3 font-medium">Field</th>
                <th scope="col" className="py-1 pr-3 font-medium">Expected</th>
                <th scope="col" className="py-1 font-medium">Actual in ERP</th>
              </tr>
            </thead>
            <tbody>
              {details.map((d) => (
                <tr key={d.field} className="border-t border-border/60">
                  <th scope="row" className="py-1 pr-3 font-mono font-normal">{d.field}</th>
                  <td className="py-1 pr-3 font-mono">{d.expected}</td>
                  <td className="py-1 font-mono text-danger">{d.actual}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-muted">No automatic correction. A fix needs a new approved change.</p>
        </div>
      )}
    </div>
  );
}
