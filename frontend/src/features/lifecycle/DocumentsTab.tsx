import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ListCard } from '@/components/patterns/ListCard';
import { formatDate } from '@/features/risk/detail/format';
import { useIsNarrow } from '@/lib/useMediaQuery';
import { FileText } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorState, Select, Skeleton, Table, TBody, TD, TH, THead, TR, type BadgeTone } from '@/components/ui';
import { useDocuments } from './api';
import { DOC_LABEL, sortDocumentsByUrgency } from './logic';
import type { DocumentStatus } from './types';

const STATUS_TONE: Record<DocumentStatus, BadgeTone> = { VALID: 'success', EXPIRING: 'warning', EXPIRED: 'danger', MISSING: 'danger' };
const STATUS_LABEL: Record<DocumentStatus, string> = { VALID: 'Valid', EXPIRING: 'Expiring', EXPIRED: 'Expired', MISSING: 'Missing' };

export function DocumentsTab() {
  const q = useDocuments();
  const [status, setStatus] = useState<'' | DocumentStatus>('');
  const narrow = useIsNarrow();

  const rows = useMemo(
    () => sortDocumentsByUrgency((q.data ?? []).filter((d) => !status || d.status === status)),
    [q.data, status],
  );

  if (q.isPending) return <Skeleton className="h-64 w-full" aria-busy="true" />;
  if (q.isError) return <ErrorState message="Could not load documents." onRetry={() => void q.refetch()} />;
  if (q.data.length === 0) return <EmptyState icon={<FileText />} title="No documents on file" description="Qualification and compliance documents will be listed here." action={<Button asChild variant="secondary" size="sm"><Link to="?tab=pipeline">Open the pipeline</Link></Button>} />;

  const badge = (s: DocumentStatus) => <Badge tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Badge>;
  const expiry = (date: string | null) => (date ? formatDate(date) : 'Not on file');

  return (
    <ListCard
      onClearFilters={status ? () => setStatus('') : undefined}
      filters={
        <Select aria-label="Document status" className="w-full sm:w-48" value={status} onChange={(e) => setStatus(e.target.value as '' | DocumentStatus)}>
          <option value="">All statuses</option>
          {(Object.keys(STATUS_LABEL) as DocumentStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={<FileText />} title="No documents with this status." description="Pick another status or clear the filter." action={<Button variant="secondary" size="sm" onClick={() => setStatus('')}>Show all documents</Button>} />
      ) : narrow ? (
        <ul aria-label="Supplier documents" className="divide-y divide-border">
          {rows.map((d) => (
            <li key={d.id} data-testid="doc-row" className="flex items-start justify-between gap-3 px-5 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium">{d.supplier_name}</p>
                <p className="text-13 text-muted">
                  {DOC_LABEL[d.type] ?? d.type}, {d.expires_on ? `expires ${formatDate(d.expires_on)}` : 'not on file'}
                </p>
              </div>
              {badge(d.status)}
            </li>
          ))}
        </ul>
      ) : (
        <Table stickyHeader maxHeight="32rem" aria-label="Supplier documents">
          <THead>
            <TR>
              <TH>Supplier</TH>
              <TH>Document</TH>
              <TH>Status</TH>
              <TH>Expires</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((d) => (
              <TR key={d.id} data-testid="doc-row">
                <TD className="font-medium">{d.supplier_name}</TD>
                <TD>{DOC_LABEL[d.type] ?? d.type}</TD>
                <TD>{badge(d.status)}</TD>
                <TD className="whitespace-nowrap tabular-nums">{expiry(d.expires_on)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
    </ListCard>
  );
}
