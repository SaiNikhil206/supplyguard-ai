/**
 * Saved views (FR-11, R-24): filter presets kept in browser storage only, one list per tenant,
 * user and screen. No server contract. Limits follow API_CONTRACT_CHANGES.md section I.
 */
export type SavedScreen = 'SUPPLIERS' | 'RISK_CASES' | 'LIFECYCLE';

export interface SavedView {
  id: string;
  name: string;
  filters: Record<string, string>;
}

export const MAX_VIEWS = 20;
export const MAX_NAME = 60;

export const viewsKey = (tenantId: string, userId: string, screen: SavedScreen) => `sg.views.${tenantId}.${userId}.${screen}`;

const isView = (v: unknown): v is SavedView => {
  const view = v as SavedView | null;
  return !!view && typeof view.id === 'string' && typeof view.name === 'string' && typeof view.filters === 'object' && view.filters !== null;
};

/** Never throws: blocked storage or a corrupted value reads as no views. */
export function readViews(key: string): SavedView[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isView) : [];
  } catch {
    return [];
  }
}

/** False when the browser refuses the write (private mode, quota). */
export function writeViews(key: string, views: SavedView[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(views));
    return true;
  } catch {
    return false;
  }
}

export const sameFilters = (a: Record<string, string>, b: Record<string, string>) => {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
};

/** Only the filters that are set. */
export const setFilters = (filters: Record<string, string | undefined>): Record<string, string> =>
  Object.fromEntries(Object.entries(filters).filter((e): e is [string, string] => !!e[1]));
