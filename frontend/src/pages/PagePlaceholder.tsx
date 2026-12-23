import type { LucideIcon } from 'lucide-react';
import { Hammer } from 'lucide-react';
import { PageHeader } from '@/components/patterns';

export interface PagePlaceholderProps {
  title: string;
  eyebrow?: string;
  description?: string;
  icon?: LucideIcon;
}

/** "Coming next" page in the v3 style. Other R-14/R-15/R-16 sessions replace the pages that use it. */
export function PagePlaceholder({
  title,
  eyebrow,
  description = 'This screen is coming next.',
  icon: Icon = Hammer,
}: PagePlaceholderProps) {
  return (
    <section className="space-y-6">
      <PageHeader eyebrow={eyebrow} title={title} description={description} />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-8 shadow-soft">
        <div aria-hidden="true" className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-brand-gradient opacity-15 blur-2xl" />
        <div aria-hidden="true" className="absolute -bottom-12 left-1/3 h-36 w-36 rounded-full bg-brand-gradient opacity-10 blur-2xl" />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow">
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
