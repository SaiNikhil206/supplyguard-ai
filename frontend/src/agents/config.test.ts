import { describe, expect, it } from 'vitest';
import { AGENT_CONFIG, getAgentDef } from './config';

describe('AGENT_CONFIG', () => {
  it('has unique ids', () => {
    const ids = AGENT_CONFIG.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(['supplier-safeguard', 'supplier-lifecycle']);
  });

  it('uses /agents/<id> as basePath', () => {
    for (const a of AGENT_CONFIG) expect(a.basePath).toBe(`/agents/${a.id}`);
  });

  it('gives every sidebar item a label, path and icon', () => {
    for (const a of AGENT_CONFIG) {
      expect(a.sidebar.length).toBeGreaterThan(0);
      for (const i of a.sidebar) {
        expect(i.label).toBeTruthy();
        expect(i.short).toBeTruthy();
        expect(i.path.startsWith('/')).toBe(true);
        expect(i.icon).toBeTruthy();
      }
    }
  });

  it('puts lifecycle screens under its basePath', () => {
    const lc = getAgentDef('supplier-lifecycle')!;
    expect(lc.sidebar.map((i) => i.path)).toEqual(
      ['onboarding', 'qualification', 'performance', 'offboarding'].map((s) => `${lc.basePath}/${s}`),
    );
  });

  it('getAgentDef hits and misses', () => {
    expect(getAgentDef('supplier-safeguard')?.name).toBe('Supplier Safeguard');
    expect(getAgentDef('nope')).toBeUndefined();
  });
});
