const format = (iso: string, extra: Intl.DateTimeFormatOptions): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC', ...extra }).format(d);
};

/** "2026-12-02T10:15:00Z" -> "2 Dec 2026". */
export const dayLabel = (iso: string): string => format(iso, {});

/** "2026-12-02T10:15:00Z" -> "2 Dec 2026, 10:15 UTC". */
export const dayTimeLabel = (iso: string): string => {
  const out = format(iso, { hour: '2-digit', minute: '2-digit', hour12: false });
  return out === iso ? iso : `${out} UTC`;
};
