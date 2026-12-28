import { Sparkles } from 'lucide-react';
import type { RiskAnalysis, RiskCaseState } from '@/api/types';
import { Card } from '@/components/ui';
import { AnalysisPanel } from '@/features/risk/analysis';

export interface AnalysisSlotProps {
  caseId: string;
  status: RiskCaseState;
  analysis: RiskAnalysis | null;
}

export function AnalysisSlot({ status, analysis }: AnalysisSlotProps) {
  return (
    <Card data-tour="ai-analysis">
      <section aria-labelledby="analysis-heading" className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles aria-hidden="true" className="h-4 w-4 text-primary" />
          <h2 id="analysis-heading" className="text-base font-semibold">
            AI risk analysis
          </h2>
          <span className="rounded-full border border-primary/30 px-2 text-xs font-semibold text-primary">AI</span>
        </div>
        <div data-testid="analysis-slot">
          <AnalysisPanel analysis={analysis} status={status} />
        </div>
      </section>
    </Card>
  );
}
