import type { ReactNode } from 'react';
import { CircleAlert, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export interface ErrorStateProps {
  title?: string;
  message: string;
  correlationId?: string;
  onRetry?: () => void;
  /** Replaces the Retry button. */
  actions?: ReactNode;
  /** `h1` when the error is the whole page. */
  titleAs?: 'h1' | 'h3';
  className?: string;
}

export function ErrorState({ title = 'Something went wrong', message, correlationId, onRetry, actions, titleAs: Title = 'h3', className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-2 px-4 py-12 text-center', className)}>
      <div
        aria-hidden="true"
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-card shadow-raised ring-8 ring-surface-2 [&_svg]:h-6 [&_svg]:w-6 text-danger"
      >
        <CircleAlert className="h-6 w-6" />
      </div>
      <Title className="text-lg font-semibold text-foreground">{title}</Title>
      <p className="max-w-md text-sm text-muted">{message}</p>
      {correlationId && <p className="font-mono text-xs text-muted">Correlation ID: {correlationId}</p>}
      {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
      {onRetry && !actions && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}
