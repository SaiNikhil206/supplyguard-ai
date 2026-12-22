import { useState } from 'react';
import { BarList } from '@/components/patterns';
import { Segmented } from '@/components/ui/Segmented';
import type { CountDatum } from '@/lib/overviewStats';

export type MixField = 'category' | 'country';

/** Suppliers grouped by category or country (region), switchable. */
export function SupplierMix({ byCategory, byCountry }: { byCategory: CountDatum[]; byCountry: CountDatum[] }) {
  const [field, setField] = useState<MixField>('category');
  const data = field === 'category' ? byCategory : byCountry;
  const noun = field === 'category' ? 'category' : 'country';
  return (
    <div className="flex flex-1 flex-col items-start gap-4">
      <Segmented<MixField>
        aria-label="Group suppliers by"
        value={field}
        onValueChange={setField}
        items={[
          { value: 'category', label: 'Category' },
          { value: 'country', label: 'Region' },
        ]}
      />
      <BarList
        aria-label={`Suppliers by ${noun}`}
        className="w-full flex-1 justify-start"
        items={data.map((d) => ({ id: d.key, label: d.label, value: d.value, display: d.value }))}
      />
    </div>
  );
}
