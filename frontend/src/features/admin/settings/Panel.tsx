import type { ReactNode } from 'react';

/** One settings group: title, one line, its fields. */
export function Panel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 shadow-soft">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-13 text-muted">{description}</p>
      <div className="mt-4 space-y-5">{children}</div>
    </section>
  );
}
