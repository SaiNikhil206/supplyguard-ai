/** Small wording helpers of the lifecycle tabs. */

const regions = new Intl.DisplayNames(['en'], { type: 'region' });

/** "IN" -> "India"; anything that is not a region code is shown as it came. */
export function countryName(code: string): string {
  return /^[A-Z]{2}$/.test(code) ? (regions.of(code) ?? code) : code;
}

export const daysInStage = (days: number): string => `${days} ${days === 1 ? 'day' : 'days'} in stage`;

/** "2026-06" -> "Jun". */
export function monthName(month: string): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? month : d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
}
