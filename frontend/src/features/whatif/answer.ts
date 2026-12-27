import type { WhatIfResult } from "@/api/whatif";
import { formatMoney } from "@/components/ui/Money";
import { daysLabel } from "@/features/recommendations/format";
import { eventTypeLabel } from "@/lib/caseText";

/** "an 8-day", "an 11-day", "an 18-day"; every other length from 1 to 30 takes "a". */
const article = (days: number) => ([8, 11, 18].includes(days) ? "An" : "A");

/** The headline that answers the question, built only from what the simulation returned. */
export function answer(result: WhatIfResult, supplierName: string): string {
  const { scenario, affected_pos: rows, best_option_estimate: best } = result;
  const days = scenario.duration_days;
  const what = `${article(days)} ${days}-day ${eventTypeLabel(scenario.event_type).toLowerCase()} at ${supplierName}`;
  const orders = new Set(rows.map((p) => p.po_id)).size;
  if (orders === 0) return `${what} affects no open purchase order.`;

  const sentences = [`${what} puts ${orders} purchase order${orders === 1 ? "" : "s"} worth ${formatMoney(result.exposure)} at risk.`];
  const uncovered = best?.uncovered_item_ids ?? [];
  const short = rows
    .filter((p) => p.shortage)
    .sort((a, b) => (a.inventory_coverage_days ?? Infinity) - (b.inventory_coverage_days ?? Infinity))[0];

  if (short) {
    const cover = short.inventory_coverage_days;
    const lasts = cover === null ? `${short.item_id} will run short` : `Stock of ${short.item_id} lasts ${daysLabel(cover)}`;
    const item = best?.items.find((i) => i.item_id === short.item_id);
    const rec = item?.status === "RECOMMENDED" ? item.recommended : null;
    let then = "";
    if (rec) {
      const lead = rec.lead_time_days;
      if (lead === null) then = ", and the lead time of its best option is not known";
      else if (cover !== null && lead <= cover) then = ", and an option below can cover it in time";
      else then = `, and its best option takes ${daysLabel(lead)}`;
    }
    sentences.push(`${lasts}${then}.`);
  } else if (rows.some((p) => p.inventory_coverage_days === null)) {
    sentences.push("Stock cover is not known for every item.");
  } else {
    sentences.push("No shortage is expected from stock on hand.");
  }

  if (uncovered.length > 0) sentences.push(`No option covers ${uncovered.join(", ")}.`);
  else if (short && !best) sentences.push("No option covers the gap yet.");
  return sentences.join(" ");
}
