import { Select } from '@/components/ui';
import { STATUS_META } from '@/components/ui/StatusBadge';
import type { RiskCaseState } from '@/api/types';
import { STATES } from './filterOptions';

interface Props {
  status: RiskCaseState | undefined;
  onStatus: (s: RiskCaseState | undefined) => void;
}

export function CaseFilters({ status, onStatus }: Props) {
  return (
    <>
      <label htmlFor="risk-status-filter" className="sr-only">
        Status
      </label>
      <Select
        id="risk-status-filter"
        value={status ?? ''}
        onChange={(e) => onStatus((e.target.value || undefined) as RiskCaseState | undefined)}
        className="w-full sm:w-56"
      >
        <option value="">All statuses</option>
        {STATES.map((s) => (
          <option key={s} value={s}>
            {STATUS_META[s].label}
          </option>
        ))}
      </Select>
    </>
  );
}
