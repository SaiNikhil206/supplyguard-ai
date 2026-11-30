import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loginAs } from '@/test/loginAs';
import { resetAgentsMock, setAgentStatus } from '@/mocks/agents';
import { useAgents } from '../queries';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('useAgents', () => {
  beforeEach(async () => {
    await loginAs();
  });
  afterEach(resetAgentsMock);

  it('returns both mock agents', async () => {
    const { result } = renderHook(() => useAgents(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((a) => a.id)).toEqual(['supplier-safeguard', 'supplier-lifecycle']);
    expect(result.current.data?.every((a) => a.status === 'ACTIVE')).toBe(true);
  });

  it('reflects a flipped status', async () => {
    setAgentStatus('supplier-lifecycle', 'PAUSED', 'Paused by admin');
    const { result } = renderHook(() => useAgents(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[1]).toMatchObject({ status: 'PAUSED', status_reason: 'Paused by admin' });
  });
});
