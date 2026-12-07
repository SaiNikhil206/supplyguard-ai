import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/ui';
import { CasePicker } from '@/features/recommendations/CasePicker';
import { CaseSwitcher } from '@/features/recommendations/CaseSwitcher';
import { CaseRecommendations } from '@/features/recommendations/CaseRecommendations';

export default function AiRecommendations() {
  const [params] = useSearchParams();
  const caseId = params.get('case');
  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="AI decision support"
        title="AI Recommendations"
        description="Ranked recovery options with cost, lead time, trade-offs and the evidence behind them."
      />
      {caseId ? (
        <>
          <CaseSwitcher caseId={caseId} />
          <CaseRecommendations caseId={caseId} />
        </>
      ) : (
        <CasePicker />
      )}
    </section>
  );
}
