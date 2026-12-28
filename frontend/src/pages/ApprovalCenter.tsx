import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Clock, MousePointerClick, Search, ShieldCheck, Wallet } from "lucide-react";
import { useApprovalQueue } from "@/api/approvals";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState, Input, PageHeader, Skeleton, toast } from "@/components/ui";
import { CasePanel } from "@/features/approvals/CasePanel";
import { waitingTime } from "@/features/approvals/format";
import { HistoryTable, QueueTable } from "@/features/approvals/Tables";
import { StatStrip } from "@/components/patterns/StatStrip";

const panel =
  "rounded-lg border border-border bg-card shadow-soft";

const notify = (message: string, tone: "success" | "error") =>
  tone === "success" ? toast.success(message) : toast.error(message);

export default function ApprovalCenter() {
  const { me, hasRole } = useAuth();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("case");
  const { pending, decided, isLoading, error, refetch } = useApprovalQueue();

  // Open with the first waiting case selected; the selection lives in the URL.
  const firstPending = pending[0]?.id;
  useEffect(() => {
    if (!isLoading && !error && !selectedId && firstPending) {
      setParams({ case: firstPending }, { replace: true });
    }
  }, [isLoading, error, selectedId, firstPending, setParams]);

  const panelRef = useRef<HTMLDivElement>(null);
  const select = (id: string) => {
    setParams({ case: id }, { replace: true });
    // Below 1280 px the decision sits under the list: bring it into view.
    if (window.matchMedia?.("(max-width: 1279px)").matches) {
      panelRef.current?.scrollIntoView?.({ block: "start" });
    }
  };
  const canDecide = hasRole("PROCUREMENT_MANAGER");
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? pending.filter((c) =>
        `${c.id} ${c.supplier_name ?? c.supplier_id}`.toLowerCase().includes(needle),
      )
    : pending;

  const oldest = pending.length
    ? pending.reduce((a, b) => (a.updated_at < b.updated_at ? a : b))
    : null;
  const total = pending.reduce((sum, c) => sum + Number(c.exposure.amount), 0);
  const currency = pending[0]?.exposure.currency ?? "INR";

  return (
    <section className="space-y-5">
      <PageHeader
        title="Approval Center"
        description="Review AI recommendations, decide, and watch the approved change execute."
      >
        {!isLoading && !error && (
          <StatStrip
            items={[
              { label: "Waiting for approval", value: pending.length, icon: <ShieldCheck />, tone: "warning" },
              {
                label: "Exposure waiting",
                value: new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
                  style: "currency",
                  currency,
                  maximumFractionDigits: 0,
                }).format(total),
                icon: <Wallet />,
              },
              {
                label: "Longest wait",
                value: oldest ? waitingTime(oldest.updated_at) : "-",
                hint: oldest ? oldest.id : "Nothing waiting",
                icon: <Clock />,
                tone: "info",
              },
            ]}
          />
        )}
      </PageHeader>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading approvals"
          className="grid gap-5 xl:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)]"
        >
          <div className="space-y-3">
            <Skeleton className="h-32 rounded-lg" />
            <Skeleton className="h-32 rounded-lg" />
          </div>
          <Skeleton className="h-96 rounded-lg" />
        </div>
      ) : error ? (
        <div className={panel}>
          <ErrorState
            message={
              error instanceof ApiError
                ? error.message
                : "Could not load approvals."
            }
            correlationId={
              error instanceof ApiError
                ? (error.correlationId ?? undefined)
                : undefined
            }
            onRetry={refetch}
          />
        </div>
      ) : (
        <>
          {/* Read order: waiting list, decision, history. From 1280 px the decision takes the right column. */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(22rem,26rem)_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
            <aside
              aria-label="Approval queue"
              className={`${panel} flex min-w-0 flex-col overflow-hidden xl:col-start-1 xl:row-start-1`}
            >
              <div className="space-y-3 border-b border-border/60 p-4">
                <h2 className="text-sm font-semibold">
                  Waiting for approval ({pending.length})
                </h2>
                <div className="relative">
                  <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input
                    type="search"
                    aria-label="Search queue"
                    placeholder="Search case or supplier"
                    className="pl-9"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
              </div>
              <div className="max-h-[32rem] overflow-y-auto p-3">
                <QueueTable items={visible} noMatch={pending.length > 0 && visible.length === 0} selectedId={selectedId} onSelect={select} onClearSearch={() => setQuery("")} />
              </div>
              {(pending.length === 0 || visible.length > 0) && (
                <p className="border-t border-border/60 px-4 py-2.5 text-center text-xs text-muted">
                  {pending.length === 0 ? "Queue is empty" : "No more items"}
                </p>
              )}
            </aside>
            <div ref={panelRef} className="min-w-0 scroll-mt-20 xl:col-start-2 xl:row-span-2 xl:row-start-1">
              {selectedId ? (
                <CasePanel
                  caseId={selectedId}
                  canDecide={canDecide}
                  actor={me?.user.full_name ?? "You"}
                  onNotice={notify}
                />
              ) : (
                <div
                  className={`${panel} flex flex-col items-center gap-2 px-6 py-12 text-center`}
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-foreground/5 text-muted">
                    <MousePointerClick aria-hidden="true" className="h-6 w-6" />
                  </span>
                  <p className="text-sm text-muted">
                    {pending.length === 0
                      ? "Nothing is waiting for your decision."
                      : "Select a case to review its recommendation."}
                  </p>
                  {pending.length === 0 && (
                    <Link
                      to="/risk"
                      className="inline-flex min-h-6 items-center rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Review open risk cases
                    </Link>
                  )}
                </div>
              )}
            </div>
            <div className={`${panel} min-w-0 overflow-hidden xl:col-start-1 xl:row-start-2`}>
              <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold">
                Decision history ({decided.length})
              </h2>
              <HistoryTable
                rows={decided}
                selectedId={selectedId}
                onSelect={select}
              />
            </div>
          </div>
        </>
      )}
    </section>
  );
}
