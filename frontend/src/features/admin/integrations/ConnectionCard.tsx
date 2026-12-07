import { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Clock, LifeBuoy, RotateCcw, XCircle } from "lucide-react";
import type { Connection } from "@/api/admin/integrations";
import { Alert, AlertDescription, Card, CardBody, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KIND_META, STATUS_META } from "./statusMeta";
import { relativeTime } from "./relativeTime";

const STATUS_ICON = { UP: CheckCircle2, DEGRADED: AlertTriangle, DOWN: XCircle, FALLBACK: RotateCcw } as const;

/** Status as icon plus text (never colour alone). */
export function StatusPill({ status }: { status: Connection["status"] }) {
  const meta = STATUS_META[status];
  const Icon = STATUS_ICON[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1", meta.pill)}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {meta.label}
    </span>
  );
}

const LATENCY_SCALE_MS = 3000;

export function ConnectionCard({ connection: c }: { connection: Connection }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const meta = STATUS_META[c.status];
  const kind = KIND_META[c.kind];
  const pct = c.latency_ms === null ? 0 : Math.max(4, Math.min(100, (c.latency_ms / LATENCY_SCALE_MS) * 100));
  return (
    <Card data-testid={`connection-${c.id}`} className="flex h-full w-full flex-col rounded-2xl transition-shadow hover:shadow-lift">
      <CardHeader className="items-start">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-sm font-bold text-muted ring-1 ring-border"
          >
            {kind.mono}
          </span>
          <div className="min-w-0 space-y-1">
            <CardTitle className="truncate text-base leading-tight">{c.name}</CardTitle>
            <CardDescription className="text-xs">{kind.sub}</CardDescription>
          </div>
        </div>
        <StatusPill status={c.status} />
      </CardHeader>
      <CardBody className="flex-1 space-y-4">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-1.5">
            <dt className="text-xs text-muted">Latency</dt>
            <dd className="font-semibold tabular-nums">{c.latency_ms === null ? "—" : `${c.latency_ms} ms`}</dd>
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className={cn("h-full rounded-full transition-all duration-500", meta.bar)} style={{ width: `${pct}%` }} />
            </div>
          </div>
          <div className="space-y-1.5">
            <dt className="text-xs text-muted">Last success</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              {relativeTime(c.last_success_at)}
            </dd>
          </div>
        </dl>
        {c.fallback_note && (
          <Alert variant="info" className="text-sm">
            <LifeBuoy className="h-4 w-4" aria-hidden="true" />
            <AlertDescription>{c.fallback_note}</AlertDescription>
          </Alert>
        )}
      </CardBody>
      {c.last_error && (
        <CardFooter className="flex-col items-stretch gap-2">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 self-start text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
            {open ? "Hide last error" : "Show last error"}
          </button>
          {open && (
            <div
              id={panelId}
              className="space-y-1 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm duration-200 animate-in fade-in slide-in-from-top-1"
            >
              <p className="font-mono text-xs font-semibold">{c.last_error.code}</p>
              <p>{c.last_error.message}</p>
              <p className="text-xs text-muted">{relativeTime(c.last_error.at)}</p>
            </div>
          )}
        </CardFooter>
      )}
    </Card>
  );
}
