import { useMemo, useState } from 'react';
import { FileText } from 'lucide-react';
import { Badge, EmptyState, ErrorState, Select, Skeleton, Table, TBody, TD, TH, THead, TR, type BadgeTone } from '@/components/ui';
import { useDocuments } from './api';
import { DOC_LABEL, sortDocumentsByUrgency } from './logic';
import type { DocumentStatus } from './types';

const STATUS_TONE: Record<DocumentStatus, BadgeTone> = { VALID: 'success', EXPIRING: 'warning', EXPIRED: 'danger', MISSING: 'danger' };
const STATUS_LABEL: Record<DocumentStatus, string> = { VALID: 'Valid', EXPIRING: 'Expiring', EXPIRED: 'Expired', MISSING: 'Missing' };

export function DocumentsTab() {
  const q = useDocuments();
  const [status, setStatus] = useState<'' | DocumentStatus>('');

  const rows = useMemo(
    () => sortDocumentsByUrgency((q.data ?? []).filter((d) => !status || d.status === status)),
    [q.data, status],
  );

  if (q.isPending) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState message="Could not load documents." onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyState icon={<FileText />} title="No documents on file" description="Qualification and compliance documents will be listed here." />;

  return (
    <div className="space-y-4">
      <Select aria-label="Document status" className="w-48" value={status} onChange={(e) => setStatus(e.target.value as '' | DocumentStatus)}>
        <option value="">All statuses</option>
        {(Object.keys(STATUS_LABEL) as DocumentStatus[]).map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </Select>
      <div className="rounded-2xl border border-border/60 bg-card">
        <Table density="compact" stickyHeader maxHeight="32rem" aria-label="Supplier documents">
          <THead>
            <TR>
              <TH>Supplier</TH>
              <TH>Document</TH>
              <TH>Status</TH>
              <TH>Expires</TH>
            </TR>
          </THead>
          <TBody>
            {rows.length === 0 ? (
              <TR>
                <TD colSpan={4} className="py-8 text-center text-muted">
                  No documents with this status.
                </TD>
              </TR>
            ) : (
              rows.map((d) => (
                <TR key={d.id} data-testid="doc-row">
                  <TD className="font-medium">{d.supplier_name}</TD>
                  <TD>{DOC_LABEL[d.type] ?? d.type}</TD>
                  <TD>
                    <Badge tone={STATUS_TONE[d.status]}>{STATUS_LABEL[d.status]}</Badge>
                  </TD>
                  <TD className="tabular-nums">{d.expires_on ?? '-'}</TD>
                </TR>
              ))
            )}
          </TBody>
        </Table>
      </div>
    </div>
  );
}
