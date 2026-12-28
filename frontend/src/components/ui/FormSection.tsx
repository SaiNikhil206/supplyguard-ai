import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface FormSectionProps {
  title: string;
  /** Plain-language description shown in the left column on wide screens. */
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Enterprise settings layout: title and description on the left, fields in a card on the right. Stacks below lg. */
export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <section className={cn('grid gap-4 py-6 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] lg:gap-10', className)}>
      <div className="max-w-sm space-y-1">
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <div className="min-w-0 max-w-3xl">{children}</div>
    </section>
  );
}
