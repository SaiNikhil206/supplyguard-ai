import { useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useRiskCases } from '@/api/queries';
import { Select } from '@/components/ui';
import { caseName } from '@/lib/caseText';
import { PICKABLE } from './pickable';

/** Switch between cases that have recommendations; the choice lives in `?case=`. */
export function CaseSwitcher({ caseId }: { caseId: string }) {
  const id = useId();
  const [, setParams] = useSearchParams();
  const q = useRiskCases();
  const cases = (q.data?.results ?? []).filter((c) => PICKABLE.includes(c.status));
  if (cases.length < 2) return null;
  return (
    <div className="flex max-w-full items-center gap-2">
      <label htmlFor={id} className="text-13 font-medium">
        Case
      </label>
      <Select id={id} value={caseId} className="w-[min(20rem,calc(100vw-6rem))]" onChange={(e) => setParams({ case: e.target.value }, { replace: true })}>
        {!cases.some((c) => c.id === caseId) && <option value={caseId}>{caseId}</option>}
        {cases.map((c) => (
          <option key={c.id} value={c.id}>
            {c.id}: {caseName(c)}
          </option>
        ))}
      </Select>
    </div>
  );
}
