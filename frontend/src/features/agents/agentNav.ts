import { AGENT_CONFIG, type AgentDef } from '@/agents/config';

const inPath = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

/** Agent owning the current URL: basePath prefix or any of its sidebar item paths. */
export function findActiveAgent(pathname: string): AgentDef | undefined {
  return AGENT_CONFIG.find((a) => inPath(pathname, a.basePath) || a.sidebar.some((s) => inPath(pathname, s.path)));
}

export const isHubPath = (pathname: string) => pathname === '/agents' || pathname === '/agents/';
