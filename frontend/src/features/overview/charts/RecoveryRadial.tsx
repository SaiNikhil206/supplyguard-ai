import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from 'recharts';
import { compactInr } from '@/lib/format';
import { hsl } from './palette';

/** Radial gauge: share of exposure that has been recovered. */
export function RecoveryRadial({ pct, recovered, exposed }: { pct: number; recovered: number; exposed: number }) {
  const summary = `Recovery rate ${pct}%: ${compactInr(recovered)} recovered against ${compactInr(exposed)} still exposed.`;
  return (
    <div className="flex flex-1 flex-col">
      <p className="sr-only">{summary}</p>
      <div role="img" aria-label="Radial gauge of recovery rate" className="relative min-h-44 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            data={[{ name: 'Recovery', value: pct }]}
            innerRadius="72%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" cornerRadius={12} fill="#10b981" background={{ fill: hsl('surface-2') }} isAnimationActive={false} />
          </RadialBarChart>
        </ResponsiveContainer>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">{pct}%</span>
          <span className="text-xs text-muted">recovered</span>
        </div>
      </div>
      <dl aria-hidden="true" className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div className="rounded-xl bg-emerald-500/10 px-3 py-2">
          <dt className="text-muted">Recovered</dt>
          <dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{compactInr(recovered)}</dd>
        </div>
        <div className="rounded-xl bg-rose-500/10 px-3 py-2">
          <dt className="text-muted">Still exposed</dt>
          <dd className="font-semibold tabular-nums text-rose-700 dark:text-rose-300">{compactInr(exposed)}</dd>
        </div>
      </dl>
    </div>
  );
}
