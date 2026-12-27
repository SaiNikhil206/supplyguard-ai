import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Copy, GitBranch } from 'lucide-react';
import { Table, TBody, TD, TH, THead, TR, toast } from '@/components/ui';
import type { AuditEvent } from '@/api/admin/audit';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import { actionSentence, actorName, detailText, entityName, formatAt } from './format';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** The object of a row; a case links to its page. */
export function EntityLink({ e }: { e: AuditEvent }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      <span className="text-muted">{entityName(e.entity_type)}</span>
      {e.entity_type === 'RiskCase' ? (
        <Link to={`/risk/${e.entity_id}`} className={cn('inline-flex min-h-6 items-center rounded-sm font-medium text-primary hover:underline', FOCUS)}>
          {e.entity_id}
        </Link>
      ) : (
        <span className="break-all">{e.entity_id}</span>
      )}
    </span>
  );
}

export function CopyId({ id, onTrace }: { id: string; onTrace?: (id: string) => void }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setDone(true);
      toast.success('Correlation id copied');
      setTimeout(() => setDone(false), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };
  return (
    <span className="inline-flex max-w-full items-stretch overflow-hidden rounded-md border border-border bg-card font-mono text-xs font-normal">
      {onTrace ? (
        <button type="button" className={cn('flex min-h-7 items-center gap-1 px-2 text-primary hover:bg-accent', FOCUS)} onClick={() => onTrace(id)} aria-label={`Trace ${id}`}>
          <GitBranch className="h-3 w-3" aria-hidden="true" />
          {id.slice(0, 8)}…
        </button>
      ) : (
        <span className="min-w-0 break-all px-2 py-1.5">{id}</span>
      )}
      <button type="button" onClick={() => void copy()} aria-label={`Copy ${id}`} className={cn('flex min-h-7 w-7 shrink-0 items-center justify-center border-l border-border text-muted hover:bg-surface-2 hover:text-foreground', FOCUS)}>
        {done ? <Check className="h-3 w-3 text-success" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
      </button>
    </span>
  );
}

/** The raw record, for whoever needs the exact names. */
function Raw({ e, onTrace }: { e: AuditEvent; onTrace: (id: string) => void }) {
  return (
    <dl className="grid gap-x-6 gap-y-2 text-13 sm:grid-cols-[auto_1fr]">
      <dt className="text-muted">Time</dt>
      <dd>{formatAt(e.at, true)}</dd>
      <dt className="text-muted">Action name</dt>
      <dd className="break-all font-mono text-xs">{e.action}</dd>
      {e.correlation_id && (
        <>
          <dt className="text-muted">Correlation ID</dt>
          <dd>
            <CopyId id={e.correlation_id} onTrace={onTrace} />
          </dd>
        </>
      )}
      {Object.keys(e.data).length > 0 && (
        <>
          <dt className="text-muted">Data</dt>
          <dd className="whitespace-pre-wrap break-all font-mono text-xs">{JSON.stringify(e.data, null, 2)}</dd>
        </>
      )}
    </dl>
  );
}

function Toggle({ e, open, onClick }: { e: AuditEvent; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`Details of ${actionSentence(e).toLowerCase()}, ${e.entity_id}, ${formatAt(e.at, true)}`}
      className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-foreground coarse:h-11 coarse:w-11', FOCUS)}
    >
      <ChevronDown aria-hidden="true" className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
    </button>
  );
}

export function AuditTable({ events, onTrace }: { events: AuditEvent[]; onTrace: (correlationId: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const narrow = useMediaQuery('(max-width: 1023px)');
  const wide = useMediaQuery('(min-width: 1280px)');
  const toggle = (id: string) => setOpen((o) => (o === id ? null : id));

  if (narrow) {
    return (
      <ul aria-label="Audit events" className="divide-y divide-border">
        {events.map((e) => (
          <li key={e.id} className="px-5 py-3 text-sm">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{actionSentence(e)}</p>
                <p className="text-13">
                  <EntityLink e={e} />
                </p>
                <p className="text-13 text-muted">
                  {actorName(e).name}, {formatAt(e.at)}
                </p>
              </div>
              <Toggle e={e} open={open === e.id} onClick={() => toggle(e.id)} />
            </div>
            {open === e.id && (
              <div className="mt-2 border-t border-border pt-3">
                <Raw e={e} onTrace={onTrace} />
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  const columns = wide ? 6 : 5;
  return (
    <Table aria-label="Audit events" density="compact">
      <THead>
        <TR>
          <TH>Action</TH>
          <TH>Object</TH>
          <TH>Actor</TH>
          <TH>Time</TH>
          {wide && <TH>Correlation ID</TH>}
          <TH>
            <span className="sr-only">Details</span>
          </TH>
        </TR>
      </THead>
      <TBody>
        {events.map((e) => {
          const who = actorName(e);
          const detail = detailText(e);
          return (
            <Fragment key={e.id}>
              <TR className="h-14">
                <TD className="w-full min-w-48">
                  <p className="font-medium">{actionSentence(e)}</p>
                  {detail && <p className="line-clamp-1 break-all text-13 text-muted">{detail}</p>}
                </TD>
                <TD className="whitespace-nowrap">
                  <EntityLink e={e} />
                </TD>
                <TD className="whitespace-nowrap">
                  <p>{who.name}</p>
                  {who.kind && <p className="text-13 text-muted">{who.kind}</p>}
                </TD>
                <TD className="whitespace-nowrap tabular-nums">{formatAt(e.at)}</TD>
                {wide && <TD>{e.correlation_id && <CopyId id={e.correlation_id} onTrace={onTrace} />}</TD>}
                <TD>
                  <Toggle e={e} open={open === e.id} onClick={() => toggle(e.id)} />
                </TD>
              </TR>
              {open === e.id && (
                <tr className="bg-surface-2/40">
                  <td colSpan={columns} className="px-5 py-4">
                    <Raw e={e} onTrace={onTrace} />
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </TBody>
    </Table>
  );
}
