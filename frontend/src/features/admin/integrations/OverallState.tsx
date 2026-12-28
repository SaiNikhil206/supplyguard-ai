import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type Health, overallSentence } from './health';

/** Worst first: it picks the icon when the two connections differ. */
const LOOK = [
  ['down', XCircle, 'text-danger'],
  ['degraded', AlertTriangle, 'text-warning'],
  ['unknown', HelpCircle, 'text-muted'],
  ['unconfigured', RotateCcw, 'text-info'],
  ['healthy', CheckCircle2, 'text-success'],
] as const;

export function OverallState({ erp, boomi }: { erp: Health; boomi: Health }) {
  const [, Icon, color] = LOOK.find(([h]) => h === erp || h === boomi)!;
  const allHealthy = erp === 'healthy' && boomi === 'healthy';
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card px-5 py-4 shadow-soft">
      <Icon aria-hidden="true" className={cn('mt-0.5 h-6 w-6 shrink-0', color)} />
      <div className="space-y-0.5">
        <p role="status" className="text-lg font-semibold">
          {overallSentence(erp, boomi)}
        </p>
        <p className="text-13 text-muted">
          {allHealthy ? 'Status refreshes on its own.' : 'Details are shown on each connection below.'}
        </p>
      </div>
    </div>
  );
}
