import { AGENT_CONFIG, type AgentDef } from '@/agents/config';
import { navItems, type NavItem } from '@/layout/nav';

const inPath = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** Agent owning the current URL: basePath prefix or any of its sidebar item paths. */
export function findActiveAgent(pathname: string): AgentDef | undefined {
  return AGENT_CONFIG.find((a) => inPath(pathname, a.basePath) || a.sidebar.some((s) => inPath(pathname, s.path)));
}

export const isHubPath = (pathname: string) => pathname === '/agents' || pathname === '/agents/';

const agentPaths = new Set(AGENT_CONFIG.flatMap((a) => a.sidebar.map((s) => s.path)));

/** Items that belong to no agent (overview, integrations, audit, settings). */
export const sharedNavItems: NavItem[] = navItems.filter((i) => !agentPaths.has(i.path));

/** Sidebar items for the current URL. Role filtering is applied by the caller. */
export function navItemsFor(pathname: string): NavItem[] {
  if (isHubPath(pathname)) return sharedNavItems;
  const agent = findActiveAgent(pathname);
  // Pages outside any agent (/, /integrations, ...) keep the flat nav on purpose until R-14 moves the Safeguard routes.
  if (!agent) return navItems; // non-agent pages keep the full nav until R-14 moves the Safeguard routes
  const items: NavItem[] = agent.sidebar.map((s) => {
    const known = navItems.find((n) => n.path === s.path);
    return { path: s.path, label: s.label, short: s.short, icon: s.icon, roles: s.roles, group: known?.group ?? 'Agent' };
  });
  return [...items, ...sharedNavItems];
}
