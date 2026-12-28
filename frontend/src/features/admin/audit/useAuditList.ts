import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listAudit, type AuditFilters } from '@/api/admin/audit';

/** `useAudit` with the old rows kept on screen while the next page or filter loads. */
export const useAuditList = (filters: AuditFilters) =>
  useQuery({ queryKey: ['audit', filters], queryFn: () => listAudit(filters), placeholderData: keepPreviousData });
