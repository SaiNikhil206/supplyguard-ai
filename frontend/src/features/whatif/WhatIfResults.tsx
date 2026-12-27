import { AlertTriangle, CheckCircle2, ClipboardList, Timer, Wallet } from "lucide-react";
import type { WhatIfItemOption, WhatIfResult } from "@/api/whatif";
import { StatStrip } from "@/components/patterns/StatStrip";
import {
  Badge,
  EvidenceTag,
  Money,
  SeverityIcon,
  Table,
  TableEmptyRow,
  TBody,
  TD,
  TH,
  THead,
  TR,
  formatMoney,
} from "@/components/ui";
import { daysLabel } from "@/features/recommendations/format";
import { formatDate } from "@/features/risk/detail/format";
import { eventTypeLabel, plainText } from "@/lib/caseText";
import { humanize } from "@/lib/overviewStats";
import { useIsNarrow } from "@/lib/useMediaQuery";
import { InventoryCoverageChart } from "./InventoryCoverageChart";
import { OPTION_LABELS } from "./labels";

const card = "overflow-hidden rounded-lg border border-border bg-card shadow-soft";

function CardTop({ title, description }: { title: string; description?: string }) {
  return (
    <div className="px-5 pb-3 pt-4">
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="text-13 text-muted">{description}</p>}
    </div>
  );
}

function OptionRow({ item }: { item: WhatIfItemOption }) {
  const rec = item.recommended;
  return (
    <li className="space-y-1 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-medium">{item.item_id}</span>
        <span className="text-muted">{item.affected_qty} units</span>
        {item.status === "COVERED_BY_STOCK" && (
          <Badge tone="success">Covered by stock</Badge>
        )}
        {item.status === "NO_OPTION" && <Badge tone="danger">No option</Badge>}
        {rec && (
          <span className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            {OPTION_LABELS[rec.option_type]}
            {rec.supplier_id ? ` ${rec.supplier_id}` : ""}
            {rec.from_location_id ? ` from ${rec.from_location_id}` : ""}
          </span>
        )}
      </div>
      {rec && (
        <p className="flex flex-wrap gap-x-4 text-13 text-muted">
          <span>
            Lead time: {rec.lead_time_days === null ? "Not available" : daysLabel(rec.lead_time_days)}
          </span>
          <span>
            Cost change:{" "}
            {rec.estimated_cost_delta ? <Money value={rec.estimated_cost_delta} /> : "Unknown"}
          </span>
        </p>
      )}
      {item.note && <p className="text-13 text-muted">{plainText(item.note)}</p>}
    </li>
  );
}

/** The one sentence that answers the question, built only from what the simulation returned. */
function answer(result: WhatIfResult, supplierName: string): string {
  const { scenario, affected_pos: rows, best_option_estimate: best } = result;
  const what = `A ${scenario.duration_days}-day ${eventTypeLabel(scenario.event_type).toLowerCase()} at ${supplierName}`;
  const orders = new Set(rows.map((p) => p.po_id)).size;
  if (orders === 0) return `${what} affects no open purchase order.`;
  const hit = `${what} puts ${orders} purchase order${orders === 1 ? "" : "s"} worth ${formatMoney(result.exposure)} at risk.`;
  const short = rows
    .filter((p) => p.shortage)
    .sort((a, b) => (a.inventory_coverage_days ?? Infinity) - (b.inventory_coverage_days ?? Infinity))[0];
  if (short) {
    const lasts =
      short.inventory_coverage_days === null
        ? `${short.item_id} will run short`
        : `Stock of ${short.item_id} lasts ${daysLabel(short.inventory_coverage_days)}`;
    const covered = best?.items.some((i) => i.item_id === short.item_id && i.status === "RECOMMENDED");
    return `${hit} ${lasts}${covered ? ", and an option below can cover it." : ", and no option covers it yet."}`;
  }
  if (rows.some((p) => p.inventory_coverage_days === null)) return `${hit} Stock cover is not known for every item.`;
  return `${hit} No shortage is expected from stock on hand.`;
}

export function WhatIfResults({ result, supplierName }: { result: WhatIfResult; supplierName: string }) {
  const narrow = useIsNarrow();
  const best = result.best_option_estimate;
  const hasOption = !!best?.items.some((i) => i.status === "RECOMMENDED");
  const orders = new Set(result.affected_pos.map((p) => p.po_id)).size;
  const level = humanize(result.risk.level);
  const cover = (days: number | null, short: boolean) =>
    days === null ? (
      <span className="text-muted">Unknown</span>
    ) : (
      <span className={short ? "font-medium text-danger" : undefined}>
        {daysLabel(days)}
        {short ? ", short" : ""}
      </span>
    );

  return (
    <div
      className="space-y-5 duration-300 animate-in fade-in"
      aria-label="Simulation results"
      role="region"
    >
      <div className={`${card} px-5 py-4`}>
        <p className="text-lg font-semibold">{answer(result, supplierName)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-13 text-muted">
          <EvidenceTag kind="ESTIMATE" />
          <span>{result.disclaimer}</span>
          <span className="flex items-center gap-1">
            <Timer aria-hidden="true" className="h-3.5 w-3.5" />
            Computed in {result.client_ms} ms
          </span>
        </div>
      </div>

      <StatStrip
        aria-label="Estimated impact"
        items={[
          { label: "Estimated exposure", value: <Money value={result.exposure} />, icon: <Wallet /> },
          { label: "Affected POs", value: orders, icon: <ClipboardList /> },
          {
            label: "Risk (estimate)",
            value: result.risk.score,
            hint: level,
            icon: <SeverityIcon severity={result.risk.level} />,
          },
          { label: "Estimated delay", value: daysLabel(result.estimated_delay_days), icon: <Timer /> },
        ]}
      />

      <div className={card}>
        <CardTop title="Inventory cover" description="Days of stock per location against the length of the outage" />
        <div className="px-5 pb-5">
          <InventoryCoverageChart rows={result.inventory.coverage} outageDays={result.scenario.duration_days} />
        </div>
      </div>

      <div className={card}>
        <CardTop title="Affected purchase orders" />
        <div className="border-t border-border">
          <Table density="compact" stickyHeader maxHeight="24rem" aria-label="Affected purchase orders">
            <THead>
              <TR>
                <TH>PO</TH>
                {!narrow && <TH>Item</TH>}
                {!narrow && <TH numeric>Qty</TH>}
                <TH numeric>Exposure</TH>
                {!narrow && <TH>Due</TH>}
                <TH numeric>Days late (est.)</TH>
                {!narrow && <TH>Stock cover</TH>}
              </TR>
            </THead>
            <TBody>
              {result.affected_pos.length === 0 && (
                <TableEmptyRow colSpan={narrow ? 3 : 7}>No purchase orders affected</TableEmptyRow>
              )}
              {result.affected_pos.map((p) => (
                <TR key={`${p.po_id}-${p.item_id}`}>
                  <TD>
                    <span className="whitespace-nowrap font-medium">{p.po_id}</span>
                    {narrow && (
                      <span className="block text-13 text-muted">
                        {p.affected_qty} of {p.item_id}, due {formatDate(p.due_date)}. Cover:{" "}
                        {cover(p.inventory_coverage_days, p.shortage)}
                      </span>
                    )}
                  </TD>
                  {!narrow && <TD>{p.item_id}</TD>}
                  {!narrow && <TD numeric>{p.affected_qty}</TD>}
                  <TD numeric className="whitespace-nowrap">
                    <Money value={p.exposure_amount} />
                  </TD>
                  {!narrow && <TD className="whitespace-nowrap">{formatDate(p.due_date)}</TD>}
                  <TD numeric>{p.estimated_delay_days}</TD>
                  {!narrow && <TD className="whitespace-nowrap">{cover(p.inventory_coverage_days, p.shortage)}</TD>}
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      </div>

      <div className={card}>
        <div className="flex items-center gap-2 px-5 pb-3 pt-4">
          {hasOption ? (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-success" />
          ) : (
            <AlertTriangle aria-hidden="true" className="h-4 w-4 text-warning" />
          )}
          <h3 className="text-base font-semibold">Best option (estimate)</h3>
        </div>
        <div className="space-y-3 px-5 pb-5">
          {!hasOption && <p className="font-semibold">No viable option</p>}
          {best && (
            <ul className="divide-y divide-border">
              {best.items.map((i) => (
                <OptionRow key={i.item_id} item={i} />
              ))}
            </ul>
          )}
        </div>
        {best && hasOption && (
          <div className="space-y-1 border-t border-border bg-surface-2/50 px-5 py-3 text-13">
            <p className="flex flex-wrap gap-x-6 gap-y-1">
              <span>
                Total cost change: <Money value={best.total_estimated_cost_delta} />
                {!best.cost_delta_complete && " (incomplete: some options have an unknown cost)"}
              </span>
              <span>
                Longest lead time: {best.max_lead_time_days === null ? "Not available" : daysLabel(best.max_lead_time_days)}
              </span>
            </p>
            {best.uncovered_item_ids.length > 0 && (
              <p className="font-medium text-danger">No option for: {best.uncovered_item_ids.join(", ")}</p>
            )}
          </div>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className={card}>
          <CardTop title="Missing data" />
          <div className="px-5 pb-5">
            {result.data_gaps.length === 0 ? (
              <p className="text-muted">Nothing reported missing.</p>
            ) : (
              <ul className="space-y-2">
                {result.data_gaps.map((m) => (
                  <li key={m} className="flex items-start gap-2">
                    <EvidenceTag kind="MISSING_DATA" iconOnly className="mt-0.5" />
                    <span className="min-w-0 break-words">{plainText(m)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className={card}>
          <CardTop title="Assumptions" />
          <div className="px-5 pb-5">
            {result.assumptions.length === 0 ? (
              <p className="text-muted">No assumptions reported.</p>
            ) : (
              <ul className="space-y-2">
                {result.assumptions.map((a) => (
                  <li key={a} className="flex items-start gap-2">
                    <EvidenceTag kind="ASSUMPTION" iconOnly className="mt-0.5" />
                    <span className="min-w-0 break-words">{plainText(a)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
