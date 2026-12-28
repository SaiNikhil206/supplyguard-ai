import type { RiskLevel } from '@/api/types';
import type { CountDatum } from '@/lib/overviewStats';
import { SeverityLegend } from '../SeverityLegend';
import { SEVERITY_FILL } from './palette';

/** One split bar of suppliers by risk level, with counts in the legend rows. */
export function RiskLevelStack({ data }: { data: CountDatum<RiskLevel>[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const summary = `Suppliers by risk level: ${data.map((d) => `${d.value} ${d.label.toLowerCase()}`).join(', ')}; ${total} in total.`;
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Stacked bar of suppliers by risk level" className="flex h-2.5 w-full gap-[3px]">
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <span
              key={d.key}
              title={`${d.label}: ${d.value}`}
              className="rounded-full"
              style={{ flex: `${d.value} 1 0%`, background: SEVERITY_FILL[d.key] }}
            />
          ))}
      </div>
      <SeverityLegend data={data} className="mt-3 flex flex-1 flex-col justify-around" />
    </div>
  );
}
