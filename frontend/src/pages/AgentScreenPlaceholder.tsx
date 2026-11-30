import { useLocation } from 'react-router-dom';
import { findActiveAgent } from '@/features/agents/agentNav';
import { PagePlaceholder } from './PagePlaceholder';

/** Placeholder for agent screens that land in later tasks (R-15 for Lifecycle). */
export default function AgentScreenPlaceholder() {
  const { pathname } = useLocation();
  const item = findActiveAgent(pathname)?.sidebar.find((s) => s.path === pathname);
  return <PagePlaceholder title={item?.label ?? 'Agent screen'} />;
}
