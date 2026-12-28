import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { CircleHelp } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui';
import { useTour } from './context';
import { helpForPath } from './helpContent';

/** "?" help button: same place (app header) on every page, so help is consistently located (WCAG 3.2.6). */
export function PageHelp() {
  const { pathname } = useLocation();
  const { start } = useTour();
  const [open, setOpen] = useState(false);
  const { me } = useAuth();
  const help = helpForPath(pathname, me?.role);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full" aria-label="Help for this page" data-testid="page-help">
          <CircleHelp aria-hidden="true" className="h-4 w-4" />
        </Button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content
          className="fixed right-4 top-[4.25rem] z-50 grid w-[min(20rem,calc(100vw-2rem))] gap-3 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lift focus-visible:outline-none"
        >
          <DialogPrimitive.Title className="text-sm font-semibold">About this page</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-muted">{help.purpose}</DialogPrimitive.Description>
          <p className="text-sm">
            <span className="font-semibold">Key action: </span>
            {help.action}
          </p>
          <div className="flex justify-between gap-2">
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="sm">
                Close
              </Button>
            </DialogPrimitive.Close>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setOpen(false);
                // Wait a tick so the popover's focus return finishes before the tour takes focus.
                window.setTimeout(start, 0);
              }}
            >
              Restart tour
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
