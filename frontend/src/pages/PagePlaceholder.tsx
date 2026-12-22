import type { LucideIcon } from 'lucide-react';
import { Hammer } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';

export interface PagePlaceholderProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
}

/** "Coming next" page in the v3 style. Other R-14/R-15/R-16 sessions replace the pages that use it. */
export function PagePlaceholder({
  title,
  description = 'This screen is coming next.',
  icon: Icon = Hammer,
}: PagePlaceholderProps) {
  return (
    <section className="space-y-6">
      <PageHeader title={title} description={description} />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-soft">
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary shadow-raised">
            <Icon aria-hidden="true" className="h-7 w-7" />
          </span>
          <div>
            <p className="text-lg font-bold tracking-tight">Coming next</p>
            <p className="text-sm text-muted">This page is being built. The navigation, route and access rules are already in place.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
