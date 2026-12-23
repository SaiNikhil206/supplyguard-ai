import { Button, Select } from '@/components/ui';
import { STATUS_META } from '@/components/ui/StatusBadge';
import type { RiskCaseState } from '@/api/types';
import { STATES } from './filterOptions';

interface Props {
  status: RiskCaseState | undefined;
  onStatus: (s: RiskCaseState | undefined) => void;
  /** Set while any filter is on; shows "Clear filters". */
  onClear?: () => void;
}

export function CaseFilters({ status, onStatus, onClear }: Props) {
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
      {onClear && (
        <Button variant="ghost" onClick={onClear}>
          Clear filters
        </Button>
      )}
    </>
  );
}
