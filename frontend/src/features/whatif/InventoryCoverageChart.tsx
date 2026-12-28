import { BarList } from "@/components/patterns/BarList";
import type { WhatIfCoverageRow } from "@/api/whatif";
import { daysLabel } from "@/features/recommendations/format";

/**
 * Stock cover (days) per item and location against the outage length.
 * Rows with unknown cover (no daily demand in the ERP) are listed, never drawn as zero.
 */
export function InventoryCoverageChart({
  rows,
  outageDays,
}: {
  rows: WhatIfCoverageRow[];
  outageDays: number;
}) {
  const known = rows
    .filter((r) => r.coverage_days !== null)
    .map((r) => ({
      id: `${r.item_id}-${r.location_id}`,
      label: `${r.item_id}, ${r.location_id}`,
      days: r.coverage_days as number,
      short: (r.coverage_days as number) < outageDays,
    }));
  const unknown = rows.filter((r) => r.coverage_days === null);
  const shortCount = known.filter((r) => r.short).length;
  const summary = rows.length
    ? `${shortCount} of ${known.length} stock locations with known cover run out before the ${outageDays}-day outage ends.`
    : "No inventory records were returned for the affected items.";

  return (
    <div>
      <div className="sr-only">
        <table aria-label="Inventory coverage data">
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col">Location</th>
              <th scope="col">Cover days</th>
              <th scope="col">Outage days</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.item_id}-${r.location_id}`}>
                <td>{r.item_id}</td>
                <td>{r.location_id}</td>
                <td>{r.coverage_days === null ? "Unknown" : r.coverage_days}</td>
                <td>{outageDays}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mb-3 text-muted">{summary}</p>
      {known.length > 0 && (
        // The hidden table above already gives screen readers these numbers.
        <div aria-hidden="true">
        <BarList
          aria-label="Stock cover per location"
          items={[
            { id: "outage", label: "Outage length", value: outageDays, display: daysLabel(outageDays), tone: "warning" },
            ...known.map((r) => ({
              id: r.id,
              label: r.label,
              value: r.days,
              display: r.short ? `${daysLabel(r.days)}, runs out first` : daysLabel(r.days),
              tone: r.short ? ("danger" as const) : ("primary" as const),
            })),
          ]}
        />
        </div>
      )}
      {unknown.length > 0 && (
        <p className="mt-3 text-13 text-muted">
          Cover unknown (no daily demand in the ERP):{" "}
          {unknown.map((r) => `${r.item_id}, ${r.location_id}`).join("; ")}.
        </p>
      )}
    </div>
  );
}
