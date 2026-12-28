import { Link } from 'react-router-dom';
import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MessageSquare, PackageCheck, Percent, Truck } from 'lucide-react';
import { ChartCard, ChartTooltip, StatStrip } from '@/components/patterns';
import { Button, Badge, EmptyState, ErrorState, Select, Skeleton, type BadgeTone } from '@/components/ui';
import { useLifecycleSuppliers, useScorecard } from './api';
import { monthName } from './words';

const GRADE_TONE: Record<string, BadgeTone> = { A: 'success', B: 'info', C: 'warning', D: 'danger' };
const hsl = (n: string) => `hsl(var(--${n}))`;
const axisTick = { fill: hsl('muted-text'), fontSize: 12 };

export function ScorecardTab() {
  const suppliers = useLifecycleSuppliers();
  const [picked, setPicked] = useState('');
  const supplierId = picked || suppliers.data?.[0]?.id || '';
  const card = useScorecard(supplierId);

  if (suppliers.isPending) return <Skeleton className="h-64 w-full" aria-busy="true" />;
  if (suppliers.isError) return <ErrorState message="Could not load suppliers." onRetry={() => void suppliers.refetch()} />;
  if (suppliers.data.length === 0) return <EmptyState title="No suppliers to score" description="Scorecards appear once suppliers are added." action={<Button asChild variant="secondary" size="sm"><Link to="?tab=pipeline">Open the pipeline</Link></Button>} />;

  const c = card.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Supplier" className="w-full sm:w-72" value={supplierId} onChange={(e) => setPicked(e.target.value)}>
          {suppliers.data.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        {c && (
          <Badge tone={GRADE_TONE[c.grade]} className="px-3 py-1 text-sm" aria-label={`Overall grade ${c.grade}`}>
            Grade {c.grade}, {c.overall_score} of 100
          </Badge>
        )}
      </div>

      {card.isError ? (
        <ErrorState message="Could not load the scorecard." onRetry={() => void card.refetch()} />
      ) : (
        <>
          <StatStrip
            loading={c ? undefined : 4}
            items={[
              { label: 'On-time delivery', value: c ? `${c.on_time_pct}%` : null, icon: <Truck /> },
              {
                label: 'Quality',
                value: c ? `${c.quality_ppm.toLocaleString()} ppm` : null,
                hint: c ? `${c.quality_acceptance_pct}% acceptance` : undefined,
                icon: <PackageCheck />,
              },
              {
                label: 'Cost variance',
                value: c ? `${c.cost_variance_pct > 0 ? '+' : ''}${c.cost_variance_pct}%` : null,
                hint: 'vs. quoted price',
                icon: <Percent />,
              },
              { label: 'Responsiveness', value: c ? `${c.responsiveness_hours} h` : null, hint: 'avg. first reply', icon: <MessageSquare /> },
            ]}
          />
          <ChartCard title="On-time delivery, last 6 months" description="Share of deliveries on time each month, in percent">
            {c ? (
              <div role="img" aria-label="Line chart of on-time delivery over six months" className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={c.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke={hsl('border')} strokeOpacity={0.5} vertical={false} />
                    <XAxis dataKey="month" tickFormatter={monthName} tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis domain={[50, 100]} tick={axisTick} axisLine={false} tickLine={false} width={36} unit="%" />
                    <Tooltip content={<ChartTooltip seriesLabel="On-time" valueFormatter={(v) => `${v}%`} />} />
                    <Line type="monotone" dataKey="on_time_pct" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <Skeleton className="h-64 w-full" />
            )}
          </ChartCard>
        </>
      )}
    </div>
  );
}
