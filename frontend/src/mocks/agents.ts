import type { AgentStatus, AgentSummary } from '@/api/types';

const SEED: AgentSummary[] = [
  {
    id: 'supplier-safeguard',
    name: 'Supplier Safeguard',
    description:
      'Detects supplier disruptions, finds the affected purchase orders and recommends recovery options for approval.',
    status: 'ACTIVE',
    status_reason: null,
  },
  {
    id: 'supplier-lifecycle',
    name: 'Supplier Lifecycle Management',
    description:
      'Runs supplier onboarding, qualification, performance monitoring and offboarding from one place.',
    status: 'ACTIVE',
    status_reason: null,
  },
];

let agents: AgentSummary[] = SEED.map((a) => ({ ...a }));

export const listAgents = (): AgentSummary[] => agents.map((a) => ({ ...a }));

/** Test/demo helper: flip an agent to PAUSED or BLOCKED (or back to ACTIVE). */
export function setAgentStatus(id: string, status: AgentStatus, reason: string | null = null) {
  agents = agents.map((a) => (a.id === id ? { ...a, status, status_reason: reason } : a));
}

export function resetAgentsMock() {
  agents = SEED.map((a) => ({ ...a }));
}
