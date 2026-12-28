import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ScrollText, Search, SearchX } from "lucide-react";
import { Button, EmptyState, Input, PageHeader, Select, Skeleton } from "@/components/ui";
import { ListCard } from "@/components/patterns/ListCard";
import { AdminError } from "@/features/admin/ui/AdminError";
import { AUDIT_ACTIONS, AUDIT_ENTITY_TYPES, isUuid } from "@/api/admin/audit";
import { AuditTable } from "@/features/admin/audit/AuditTable";
import { TraceView } from "@/features/admin/audit/TraceView";
import { actionName, entityName } from "@/features/admin/audit/format";
import { useAuditList } from "@/features/admin/audit/useAuditList";

const PAGE_SIZE = 25; // fixed by the backend (PageNumberPagination, no page_size param)

export default function AuditCenter() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const correlationId = get("correlation_id");
  const trace = get("view") === "trace" && !!correlationId;
  const page = Math.max(1, Number(get("page")) || 1);

  const [search, setSearch] = useState(correlationId);
  const [searchError, setSearchError] = useState<string | null>(null);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in changes)) next.delete("page");
    setParams(next);
  };

  const q = useAuditList({
    entity_type: get("entity_type"),
    action: get("action"),
    from: get("from"),
    to: get("to"),
    correlation_id: correlationId,
    page,
  });

  const openTrace = (id: string) => {
    setSearch(id);
    update({ correlation_id: id, view: "trace" });
  };
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    const id = search.trim();
    if (id && !isUuid(id)) {
      setSearchError("That is not a valid correlation id. It looks like 3f2b8c1e-0a4d-4c52-9e1b-7d6f5a4b3c21.");
      return;
    }
    setSearchError(null);
    if (id) update({ correlation_id: id, view: "trace" });
    else update({ correlation_id: null, view: null });
  };


  const hasFilters = ["entity_type", "action", "from", "to"].some((k) => get(k));
  const clear = () => {
    setSearchError(null);
    setSearch("");
    setParams(new URLSearchParams());
  };
  const count = q.data?.count;
  const listed = !!q.data && q.data.results.length > 0;
  const half = "w-[calc(50%-0.25rem)] sm:w-44";
  const day = "flex items-center gap-2 text-13 text-muted w-full sm:w-auto";

  return (
    <section className="space-y-5">
      <PageHeader
        title="Audit Center"
        description="Every event, decision and ERP change, traceable end to end by correlation id."
        meta={
          !trace && count !== undefined ? (
            <p aria-live="polite">
              <strong>{`${count} ${count === 1 ? "event" : "events"}`}</strong>
              {hasFilters || correlationId ? " match your filters" : " recorded"}
            </p>
          ) : undefined
        }
      />

      <ListCard
        onClearFilters={hasFilters || correlationId || searchError ? clear : undefined}
        stale={!trace && q.isPlaceholderData}
        hint={!trace && listed ? "New events appear here as the system and your team act." : undefined}
        pagination={
          !trace && count
            ? { page, pageSize: PAGE_SIZE, total: count, onPageChange: (p) => update({ page: String(p) }) }
            : undefined
        }
        filters={
          <>
            <form role="search" aria-label="Trace by correlation id" onSubmit={onSearch} className="flex w-full items-center gap-2 sm:w-72">
              <label htmlFor="audit-correlation" className="sr-only">
                Correlation ID
              </label>
              <Input
                id="audit-correlation"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchError(null);
                }}
                invalid={!!searchError}
                aria-describedby={searchError ? "audit-correlation-error" : undefined}
                placeholder="Paste a correlation id"
                className="min-w-0 flex-1"
              />
              <Button type="submit" variant="secondary">
                <Search className="h-4 w-4" aria-hidden="true" />
                Search
              </Button>
            </form>
            <Select
              aria-label="Entity type"
              className={half}
              value={get("entity_type")}
              onChange={(e) => update({ entity_type: e.target.value, view: null })}
            >
              <option value="">All entity types</option>
              {AUDIT_ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {entityName(t)}
                </option>
              ))}
            </Select>
            <Select aria-label="Action" className={half} value={get("action")} onChange={(e) => update({ action: e.target.value, view: null })}>
              <option value="">All actions</option>
              {AUDIT_ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {actionName(a)}
                </option>
              ))}
            </Select>
            {/* The two dates wrap together. */}
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <label className={day}>
                <span className="w-10 sm:w-auto">From</span>
                <Input type="date" className="min-w-0 flex-1 sm:w-36" value={get("from")} onChange={(e) => update({ from: e.target.value })} />
              </label>
              <label className={day}>
                <span className="w-10 sm:w-auto">To</span>
                <Input type="date" className="min-w-0 flex-1 sm:w-36" value={get("to")} onChange={(e) => update({ to: e.target.value })} />
              </label>
            </div>
            {searchError && (
              <p id="audit-correlation-error" role="alert" className="w-full text-13 font-medium text-danger">
                {searchError}
              </p>
            )}
          </>
        }
      >
        {trace ? (
          <TraceView correlationId={correlationId} onBack={() => update({ view: null })} />
        ) : q.isError ? (
          <AdminError error={q.error} refetch={q.refetch} />
        ) : !q.data ? (
          <div className="divide-y divide-border" aria-busy="true">
            <span className="sr-only">Loading audit events</span>
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex h-14 items-center px-5">
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </div>
        ) : q.data.results.length > 0 ? (
          <AuditTable events={q.data.results} onTrace={openTrace} />
        ) : hasFilters || correlationId ? (
          <EmptyState icon={<SearchX />} title="No audit events match" description="Widen the date range or clear the filters." action={<Button variant="secondary" size="sm" onClick={clear}>Show all events</Button>} />
        ) : (
          <EmptyState icon={<ScrollText />} title="No audit events yet" description="Events appear here as soon as something happens." action={<Button asChild variant="secondary" size="sm"><Link to="/risk">Open risk cases</Link></Button>} />
        )}
      </ListCard>
    </section>
  );
}

const AUDIT_FORBIDDEN =
  "The audit log is available to Admin and Procurement Manager roles.";
export { AUDIT_FORBIDDEN };
