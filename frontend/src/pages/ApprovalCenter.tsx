import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Clock, MousePointerClick, Search, ShieldCheck, Wallet } from "lucide-react";
import { useApprovalQueue } from "@/api/approvals";
import { ApiError } from "@/api/client";
import { useAuth } from "@/auth/AuthProvider";
import { ErrorState, Input, PageHeader, Skeleton, toast } from "@/components/ui";
import { CasePanel } from "@/features/approvals/CasePanel";
import { waitingTime } from "@/features/approvals/format";
import { HistoryTable, QueueTable } from "@/features/approvals/Tables";
import { StatCard } from "@/features/risk/ui";

const panel =
  "rounded-2xl border border-border/60 bg-card/80 shadow-sm backdrop-blur";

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

  const select = (id: string) => setParams({ case: id }, { replace: true });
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
    <section className="space-y-6">
      <PageHeader
        eyebrow="Human in the loop"
        title="Approval Center"
        description="Review AI recommendations, decide, and watch the approved change execute."
        meta={
          !isLoading && !error ? (
            <>
              <p>
                <strong>{pending.length}</strong> waiting
              </p>
              <p>
                <strong>{decided.length}</strong> decided
              </p>
            </>
          ) : undefined
        }
      >
        {!isLoading && !error && (
          <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,17rem))]">
            <StatCard
              icon={ShieldCheck}
              label="Waiting for approval"
              value={pending.length}
              tone="bg-warning/10 text-warning"
            />
            <StatCard
              icon={Wallet}
              label="Exposure waiting"
              value={new Intl.NumberFormat(
                currency === "INR" ? "en-IN" : "en-US",
                {
                  style: "currency",
                  currency,
                  maximumFractionDigits: 0,
                },
              ).format(total)}
            />
            <StatCard
              icon={Clock}
              label="Longest wait"
              value={oldest ? waitingTime(oldest.updated_at) : "-"}
              hint={oldest ? oldest.id : "Nothing waiting"}
              tone="bg-info/10 text-info"
            />
          </div>
        )}
      </PageHeader>

      {isLoading ? (
        <div
          role="status"
          aria-label="Loading approvals"
          className="grid gap-6 lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]"
        >
          <div className="space-y-3">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
          <Skeleton className="h-96 rounded-2xl" />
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
        <div className="space-y-6">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(20rem,24rem)_minmax(0,1fr)]">
            <aside
              aria-label="Approval queue"
              className={`${panel} flex flex-col overflow-hidden lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]`}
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
              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                <QueueTable items={visible} selectedId={selectedId} onSelect={select} />
              </div>
              <p className="border-t border-border/60 px-4 py-2.5 text-center text-xs text-muted">
                {pending.length === 0
                  ? "Queue is empty"
                  : visible.length === 0
                    ? "No cases match your search"
                    : "No more items"}
              </p>
            </aside>
            <div className="lg:sticky lg:top-4">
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
                      className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Review open risk cases
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className={`${panel} overflow-hidden`}>
            <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold">
              Decision history
            </h2>
            <HistoryTable
              rows={decided}
              selectedId={selectedId}
              onSelect={select}
            />
          </div>
        </div>
      )}
    </section>
  );
}
