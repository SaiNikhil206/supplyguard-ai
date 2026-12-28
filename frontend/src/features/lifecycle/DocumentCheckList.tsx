import { CheckCircle2, XCircle } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui';
import { formatDate } from '@/features/risk/detail/format';
import { DOC_LABEL } from './logic';
import type { DocumentCheckItem, DocumentStatus } from './types';

const TONE: Record<DocumentStatus, BadgeTone> = { VALID: 'success', EXPIRING: 'warning', EXPIRED: 'danger', MISSING: 'danger' };
const LABEL: Record<DocumentStatus, string> = { VALID: 'Valid', EXPIRING: 'Expiring', EXPIRED: 'Expired', MISSING: 'Missing' };

/** Required-document summary used by the request dialog and the approvals list. */
export function DocumentCheckList({ items, label }: { items: DocumentCheckItem[]; label: string }) {
  return (
    <ul aria-label={label} className="space-y-1">
      {items.map((i) => (
        <li key={i.type} data-testid="doc-check" className="flex items-center justify-between gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            {i.status === 'VALID' ? <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-success" /> : <XCircle aria-hidden="true" className="h-4 w-4 text-danger" />}
            {DOC_LABEL[i.type]}
          </span>
          <Badge tone={TONE[i.status]} size="sm">
            {LABEL[i.status]}
            {i.expires_on ? `, ${formatDate(i.expires_on)}` : ''}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
