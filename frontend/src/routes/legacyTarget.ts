/** Flat pages that used to live under /agents/supplier-safeguard/<page>. */
const SAFEGUARD_PAGES = ['suppliers', 'risk', 'recommendations', 'approvals', 'what-if'];

/** Pure mapping of a legacy `/agents/...` pathname to its flat page (no query string). */
export function legacyAgentTarget(pathname: string): string {
  const [, , agent, ...rest] = pathname.split('/'); // ['', 'agents', agent, ...]
  const clean = rest.filter(Boolean);
  if (agent === 'supplier-lifecycle') return '/lifecycle';
  if (agent === 'supplier-safeguard') {
    return clean.length && SAFEGUARD_PAGES.includes(clean[0]) ? `/${clean.join('/')}` : '/suppliers';
  }
  return '/';
}
