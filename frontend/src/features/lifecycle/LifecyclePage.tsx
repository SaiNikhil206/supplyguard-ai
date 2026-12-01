import { Users } from 'lucide-react';
import { PagePlaceholder } from '@/pages/PagePlaceholder';

/** Placeholder: R-15 replaces this with onboarding, qualification, performance and offboarding. */
export function LifecyclePage() {
  return (
    <PagePlaceholder
      eyebrow="Governance"
      title="Supplier Lifecycle"
      description="Onboarding, qualification, performance and offboarding in one place."
      icon={Users}
    />
  );
}
