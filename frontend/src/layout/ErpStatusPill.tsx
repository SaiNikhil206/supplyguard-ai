import { Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui';
import { formatTime } from '@/features/approvals/format';
import { ERP_STATUS_META, INTEGRATION_PAGE_ROLES, useErpStatus } from '@/features/erp/api';
import { cn } from '@/lib/utils';

const PILL =
  'inline-flex h-8 max-w-[14rem] items-center gap-2 rounded-full border border-border bg-card px-3 text-13 font-medium text-foreground';

/** Header pill: ERP source name (from the API) + connection state. Links to /integrations only for roles that can open it. */
export function ErpStatusPill({ compact = false }: { compact?: boolean }) {
  const { data, isPending, isError } = useErpStatus();
  const { hasRole } = useAuth();
  if (isPending) {
    // Same footprint as the loaded pill so the header does not jump.
    return <span aria-hidden="true" data-testid="erp-pill-loading" className="skeleton h-8 w-36 shrink-0 rounded-full motion-reduce:animate-none" />;
  }

  let dot = 'bg-muted';
  let name = 'ERP status unknown';
  let state = '';
  let tip = 'The ERP connection status could not be loaded.';
  if (!isError && data) {
    const meta = ERP_STATUS_META[data.status];
    dot = meta.dot;
    name = data.display_name;
    state = meta.label;
    tip = [
      `Last sync: ${data.last_sync_at ? formatTime(data.last_sync_at) : 'never'}`,
      data.last_error ? `Last error: ${data.last_error}` : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const label = state ? `ERP: ${name}, ${state}` : name;
  // Detail pages on phones: a round dot-only target, with the same accessible name and behaviour.
  const shape = cn(PILL, compact && 'max-sm:h-10 max-sm:w-10 max-sm:justify-center max-sm:px-0');
  const content = (
    <>
      <span aria-hidden="true" className={cn('h-2 w-2 shrink-0 rounded-full', dot)} />
      {/* Phones keep the header short; the full name stays in the accessible name and the tooltip. */}
      {!compact && (
        <span aria-hidden="true" className="sm:hidden">
          ERP
        </span>
      )}
      <span className="hidden truncate sm:inline">{name}</span>
      {state && <span className="hidden font-normal text-muted sm:inline">{state}</span>}
    </>
  );
  const canOpen = hasRole(...INTEGRATION_PAGE_ROLES);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {canOpen ? (
          <Link
            to="/integrations"
            aria-label={label}
            data-testid="erp-pill"
            className={cn(shape, 'transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
          >
            {content}
          </Link>
        ) : (
          <span role="status" tabIndex={0} aria-label={label} data-testid="erp-pill" className={shape}>
            {content}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}
