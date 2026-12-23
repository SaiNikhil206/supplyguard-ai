import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, XCircle, type LucideIcon } from 'lucide-react';
import { Badge, Card, CardBody, CardDescription, CardHeader, CardTitle, type BadgeTone } from '@/components/ui';
import { cn } from '@/lib/utils';
import { relativeTime } from './relativeTime';

const STATE_ICON: Record<'success' | 'warning' | 'danger' | 'info', LucideIcon> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: RotateCcw,
};

/** State as icon plus text, never colour alone. */
export function StateBadge({ tone, label }: { tone: BadgeTone & keyof typeof STATE_ICON; label: string }) {
  const Icon = STATE_ICON[tone];
  return (
    <Badge tone={tone}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

/** The shared shape of one connection, so both read the same way. */
export function SystemCard({
  title,
  description,
  badge,
  children,
  className,
  ...rest
}: {
  title: string;
  description: string;
  badge?: ReactNode;
  children: ReactNode;
  className?: string;
  'data-testid': string;
  role?: string;
  'aria-label'?: string;
}) {
  return (
    <Card className={cn('flex w-full flex-col', className)} {...rest}>
      <CardHeader className="items-start">
        <div className="min-w-0 flex-1 basis-0 space-y-1">
          <CardTitle className="text-base leading-tight">{title}</CardTitle>
          <CardDescription className="text-13">{description}</CardDescription>
        </div>
        {badge}
      </CardHeader>
      <CardBody className="flex-1">{children}</CardBody>
    </Card>
  );
}

/** Label on the left, value on the right, hairline between rows. */
export function Facts({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-border text-sm">{children}</dl>;
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 first:pt-0 last:pb-0">
      <dt className="text-13 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

/** "3 min ago", with the exact moment on hover. */
export function Ago({ iso }: { iso: string | null }) {
  if (!iso) return <>never</>;
  return (
    <time dateTime={iso} title={new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}>
      {relativeTime(iso)}
    </time>
  );
}
