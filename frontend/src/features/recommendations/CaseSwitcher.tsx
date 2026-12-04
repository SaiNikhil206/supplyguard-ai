import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRiskCases } from '@/api/queries';
import { PICKABLE } from './pickable';

/** Switch between cases that have recommendations; the choice lives in `?case=`. */
export function CaseSwitcher({ caseId }: { caseId: string }) {
  const id = useId();
  const [, setParams] = useSearchParams();
  const q = useRiskCases();
  const cases = (q.data?.results ?? []).filter((c) => PICKABLE.includes(c.status));
  if (cases.length < 2) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="font-medium">
        Case
      </label>
      <select
        id={id}
        value={caseId}
        onChange={(e) => setParams({ case: e.target.value }, { replace: true })}
        className="min-h-[2.5rem] rounded-md border border-border bg-card px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {!cases.some((c) => c.id === caseId) && <option value={caseId}>{caseId}</option>}
        {cases.map((c) => (
          <option key={c.id} value={c.id}>
            {c.id} · {c.supplier_name ?? c.supplier_id}
          </option>
        ))}
      </select>
    </div>
  );
}
