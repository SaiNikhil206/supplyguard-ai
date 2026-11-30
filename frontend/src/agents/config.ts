import {
  Factory,
  ShieldAlert,
  Sparkles,
  CircleCheckBig,
  GitCompareArrows,
  ShieldCheck,
  UserPlus,
  BadgeCheck,
  Gauge,
  UserMinus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/api/types';

export interface AgentSidebarItem {
  path: string;
  label: string;
  /** Short label for breadcrumbs. */
  short: string;
  icon: LucideIcon;
  roles?: Role[];
}

export interface AgentDef {
  id: string;
  name: string;
  /** Fallback only: the hub shows the API description (AgentSummary.description) and uses this when it is empty. */
  description: string;
  /** `/agents/<id>` */
  basePath: string;
  icon: LucideIcon;
  sidebar: AgentSidebarItem[];
}

const LIFECYCLE = '/agents/supplier-lifecycle';

export const AGENT_CONFIG: AgentDef[] = [
  {
    id: 'supplier-safeguard',
    name: 'Supplier Safeguard',
    description:
      'Detects supplier disruptions, finds the affected purchase orders and recommends recovery options for approval.',
    basePath: '/agents/supplier-safeguard',
    icon: ShieldCheck,
    // Existing paths; R-14 moves them under basePath.
    sidebar: [
      { path: '/suppliers', label: 'Supplier Intelligence', short: 'Suppliers', icon: Factory },
      { path: '/risk', label: 'Risk Command Center', short: 'Risk', icon: ShieldAlert },
      { path: '/recommendations', label: 'AI Recommendations', short: 'Recommendations', icon: Sparkles },
      { path: '/approvals', label: 'Approval Center', short: 'Approvals', icon: CircleCheckBig },
      { path: '/what-if', label: 'What-if Simulator', short: 'What-if', icon: GitCompareArrows },
    ],
  },
  {
    id: 'supplier-lifecycle',
    name: 'Supplier Lifecycle Management',
    description:
      'Runs supplier onboarding, qualification, performance monitoring and offboarding from one place.',
    basePath: LIFECYCLE,
    icon: Users,
    sidebar: [
      { path: `${LIFECYCLE}/onboarding`, label: 'Onboarding', short: 'Onboarding', icon: UserPlus },
      { path: `${LIFECYCLE}/qualification`, label: 'Qualification', short: 'Qualification', icon: BadgeCheck },
      { path: `${LIFECYCLE}/performance`, label: 'Performance', short: 'Performance', icon: Gauge },
      { path: `${LIFECYCLE}/offboarding`, label: 'Offboarding', short: 'Offboarding', icon: UserMinus },
    ],
  },
];

export function getAgentDef(id: string): AgentDef | undefined {
  return AGENT_CONFIG.find((a) => a.id === id);
}
