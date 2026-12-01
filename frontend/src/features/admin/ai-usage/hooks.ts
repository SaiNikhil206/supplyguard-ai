import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changeCapabilityState, getAiLimits, getAiUsage, getBilling, getCapabilityStates, putAiLimits, type CapabilityId, type CapabilityState } from './api';

export const aiUsageKeys = {
  usage: (from: string, to: string) => ['admin', 'ai-usage', from, to] as const,
  billing: ['admin', 'ai-billing'] as const,
  limits: ['admin', 'ai-limits'] as const,
};

export const useAiUsage = (from: string | null, to: string | null) =>
  useQuery({
    queryKey: aiUsageKeys.usage(from ?? '', to ?? ''),
    queryFn: () => getAiUsage(from as string, to as string),
    enabled: !!from && !!to,
  });

export const useBilling = () => useQuery({ queryKey: aiUsageKeys.billing, queryFn: getBilling });

export const useAiLimits = () => useQuery({ queryKey: aiUsageKeys.limits, queryFn: getAiLimits });

export function useSaveAiLimits() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: putAiLimits,
    onSuccess: (data) => qc.setQueryData(aiUsageKeys.limits, data),
  });
}

export const capabilityKeys = { all: ['admin', 'ai-capabilities'] as const };

export const useCapabilityStates = () => useQuery({ queryKey: capabilityKeys.all, queryFn: getCapabilityStates });

export function useChangeCapabilityState() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ key, action, comment }: { key: CapabilityId; action: 'pause' | 'resume'; comment?: string }) =>
      changeCapabilityState(key, action, comment),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: capabilityKeys.all });
      void qc.invalidateQueries({ queryKey: aiUsageKeys.limits });
    },
  });
}

/** Capability key -> state, for tables that show the badge per row. Undefined while loading or for non-admins (403). */
export function useCapabilityStateMap(): Record<string, CapabilityState> | undefined {
  const q = useCapabilityStates();
  return q.data ? Object.fromEntries(q.data.map((c) => [c.key, c])) : undefined;
}
