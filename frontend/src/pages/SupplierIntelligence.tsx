import { useEffect, useRef, useState } from 'react';
import { ListCard } from '@/components/patterns/ListCard';
import { Segmented } from '@/components/ui/Segmented';
import { useSearchParams } from 'react-router-dom';
import { SavedViews } from '@/features/savedViews/SavedViews';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Building2, SearchX, Search } from 'lucide-react';
import { listSuppliers } from '@/api/endpoints';
import { useClampPage } from '@/api/useClampPage';
import { queryKeys } from '@/api/queries';
import { ApiError } from '@/api/client';
import { Button, EmptyState, ErrorState, Input, PageHeader, Select } from '@/components/ui';
import { useIsNarrow } from '@/lib/useMediaQuery';
import { SupplierList } from '@/features/suppliers/list/SupplierList';
import { SupplierTable } from '@/features/suppliers/list/SupplierTable';
import { SummaryChips } from '@/features/suppliers/list/SummaryChips';
import { countByLevel } from '@/features/suppliers/list/risk';
import { RISK_OPTIONS, filtersFromParams } from '@/features/suppliers/list/params';
import { STATUS_OPTIONS } from '@/features/suppliers/status';

const DEBOUNCE_MS = 300;
const ALL_FILTERS = { page_size: 100 };

export default function SupplierIntelligence() {
  const [params, setParams] = useSearchParams();
  const parsed = filtersFromParams(params);
  const pageSize = parsed.page_size ?? 10;
  // Always send page_size: the backend default (25) differs from this page's 10.
  const filters = { ...parsed, page_size: pageSize };

  const narrow = useIsNarrow();
  const [searchText, setSearchText] = useState(params.get('search') ?? '');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** Update params; any filter change resets to page 1 unless keepPage. */
  const update = (changes: Record<string, string | undefined>, keepPage = false) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        if (!keepPage) next.delete('page');
        return next;
      },
      { replace: true },
    );

  const onSearch = (value: string) => {
    setSearchText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => update({ search: value.trim() || undefined }), DEBOUNCE_MS);
  };

  const clear = () => {
    clearTimeout(timer.current);
    setSearchText('');
    update({ search: undefined, status: undefined, risk_level: undefined });
  };

  const applyView = (view: Record<string, string>) => {
    clearTimeout(timer.current);
    setSearchText(view.search ?? '');
    update({ search: view.search, status: view.status, risk_level: view.risk_level });
  };

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: queryKeys.suppliers(filters),
    queryFn: () => listSuppliers(filters),
    placeholderData: keepPreviousData,
  });

  // Unfiltered list feeds the risk summary chips.
  const all = useQuery({ queryKey: queryKeys.suppliers(ALL_FILTERS), queryFn: () => listSuppliers(ALL_FILTERS) });
  const counts = all.data ? countByLevel(all.data.results) : undefined;

  // ?page=N beyond the last page: the API answers 404; clamp to the last page (replace, no history).
  const clamping = useClampPage({
    error,
    page: filters.page,
    pageSize,
    fetchCount: async () => (await listSuppliers({ ...filters, page: 1 })).count,
    onClamp: (p) => update({ page: String(p) }, true),
  });

  const hasFilters = !!(filters.search || filters.status || filters.risk_level || searchText);

  const Rows = narrow ? SupplierList : SupplierTable;
  const listed = !clamping && !isError && !isPending && data.results.length > 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supplier Intelligence"
        description="Risk, reliability and disruption exposure across your supplier base."
        meta={
          data && (
            <>
              <p aria-live="polite">
                <strong>{`${data.count} ${data.count === 1 ? 'supplier' : 'suppliers'}`}</strong>
                {hasFilters ? ' match your filters' : ' in your base'}
              </p>
              {counts && (
                <p>
                  <strong>{counts.HIGH + counts.CRITICAL}</strong> high or critical risk
                </p>
              )}
            </>
          )
        }
      />

      <SummaryChips counts={counts} loading={all.isPending} active={filters.risk_level} onSelect={(lvl) => update({ risk_level: lvl })} />

      <ListCard
        filtersLabel="Supplier filters"
        onClearFilters={hasFilters ? clear : undefined}
        stale={isPlaceholderData}
        hint={
          listed
            ? hasFilters
              ? 'Clear the filters to see every supplier.'
              : 'More suppliers appear here as they are added in your ERP.'
            : undefined
        }
        pagination={
          data && data.count > 0
            ? {
                page: filters.page,
                pageSize,
                total: data.count,
                previousLabel: 'Prev',
                onPageChange: (p) => update({ page: String(p) }, true),
              }
            : undefined
        }
        filters={
          <>
          <div className="relative w-full sm:w-72">
            <label htmlFor="supplier-search" className="sr-only">
              Search
            </label>
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              id="supplier-search"
              type="search"
              placeholder="Search by name or ID"
              className="pl-9"
              value={searchText}
              onChange={(e) => onSearch(e.target.value)}
            />
          </div>

          <Segmented
            aria-label="Status"
            value={filters.status ?? 'ALL'}
            onValueChange={(v) => update({ status: STATUS_OPTIONS.find((o) => o.value === v)?.value })}
            items={[{ value: 'ALL', label: 'All' }, ...STATUS_OPTIONS]}
          />

          <div className="w-full sm:w-40">
            <label htmlFor="supplier-risk" className="sr-only">
              Risk level
            </label>
            <Select
              id="supplier-risk"
              value={filters.risk_level ?? ''}
              onChange={(e) => update({ risk_level: e.target.value || undefined })}
            >
              <option value="">All risk levels</option>
              {RISK_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>

            <SavedViews
              screen="SUPPLIERS"
              filters={{ search: filters.search, status: filters.status, risk_level: filters.risk_level }}
              onApply={applyView}
            />
          </>
        }
      >
        {clamping ? (
          <Rows loading />
        ) : isError ? (
          <ErrorState
            message={error instanceof ApiError ? error.message : 'Could not load suppliers.'}
            correlationId={error instanceof ApiError ? (error.correlationId ?? undefined) : undefined}
            onRetry={() => void refetch()}
          />
        ) : isPending ? (
          <Rows loading />
        ) : data.results.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={<SearchX />}
              title="No suppliers match these filters"
              description="Try a different search or clear the filters."
              action={<Button variant="secondary" size="sm" onClick={clear}>Show all suppliers</Button>}
            />
          ) : (
            <EmptyState
              icon={<Building2 />}
              title="No suppliers yet"
              description="Suppliers appear here once they are synced from your ERP."
              action={<Button variant="secondary" size="sm" onClick={() => void refetch()}>Check again</Button>}
            />
          )
        ) : (
          <Rows suppliers={data.results} />
        )}
      </ListCard>
    </div>
  );
}
