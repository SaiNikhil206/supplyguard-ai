import { useState } from 'react';
import { X } from 'lucide-react';
import { config } from '@/config';
import { Button } from '@/components/ui';
import { useTour } from './context';

const KEY = 'sg.demoBanner.dismissed';

function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Optional banner for judges, shown only with VITE_DEMO_BANNER=true. */
export function DemoBanner() {
  const { start } = useTour();
  const [hidden, setHidden] = useState(wasDismissed);
  if (!config.demoBanner || hidden) return null;
  return (
    <div role="region" aria-label="Demo notice" className="flex items-center gap-3 border-b border-border bg-accent px-4 py-2 text-sm text-accent-foreground md:px-8">
      <p className="min-w-0 flex-1">
        You&apos;re viewing sample data.{' '}
        <Button variant="link" className="inline h-auto text-sm font-semibold" onClick={start}>
          Start the 5-minute tour
        </Button>
      </p>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        aria-label="Dismiss demo notice"
        onClick={() => {
          try {
            sessionStorage.setItem(KEY, '1');
          } catch {
            /* ignore */
          }
          setHidden(true);
        }}
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}
