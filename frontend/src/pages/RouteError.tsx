import { RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, ErrorState } from '@/components/ui';

/** Shown when a page throws while rendering. No error text on screen: the console has it. */
export default function RouteError({ fullPage = false }: { fullPage?: boolean }) {
  const state = (
    <ErrorState
      titleAs="h1"
      title="This page could not be shown"
      message="Something went wrong while opening it. Try again, or go to the Overview."
      actions={
        <>
          <Button onClick={() => window.location.reload()}>
            <RotateCcw aria-hidden="true" className="h-4 w-4" />
            Try again
          </Button>
          <Button asChild variant="secondary">
            <Link to="/">Go to Overview</Link>
          </Button>
        </>
      }
    />
  );
  return fullPage ? <main className="flex min-h-screen items-center justify-center bg-bg text-foreground">{state}</main> : state;
}
