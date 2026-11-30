import { Coins } from 'lucide-react';
import { PagePlaceholder } from '@/pages/PagePlaceholder';

/** Placeholder: R-16 replaces this with token, cost and run charts plus the limits form (ADMIN only). */
export function AiUsagePage() {
  return (
    <PagePlaceholder
      eyebrow="Governance"
      title="AI Usage & Billing"
      description="Tokens, cost and runs per agent, with spending limits."
      icon={Coins}
    />
  );
}
