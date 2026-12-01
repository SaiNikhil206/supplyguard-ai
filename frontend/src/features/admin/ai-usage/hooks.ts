import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAiLimits, getAiUsage, getBilling, putAiLimits } from './api';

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
