/**
 * The app uses hash routing (`/#/risk?case=RC-1`). Old bookmarks and emails still carry path URLs
 * (`/risk?case=RC-1`, `/agents/supplier-safeguard/risk`). Rewrite them to the hash form before the router mounts.
 */
export interface UrlParts {
  pathname: string;
  search: string;
  hash: string;
}

/** Returns the hash-route URL (path + search + hash for the address bar), or null when no rewrite is needed. */
export function legacyPathToHashUrl({ pathname, search, hash }: UrlParts): string | null {
  if (hash.startsWith('#/')) return null; // already a hash route
  const path = pathname === '/index.html' ? '/' : pathname;
  if (path === '/' && !search) return null; // plain root (a bare "#section" hash is not a route)
  return `/#${path}${search}${hash}`;
}

/** Call once before creating the router. */
export function rewriteLegacyPathUrl(
  loc: UrlParts = window.location,
  history: Pick<History, 'replaceState'> = window.history,
): boolean {
  const next = legacyPathToHashUrl(loc);
  if (!next) return false;
  history.replaceState(null, '', next);
  return true;
}
