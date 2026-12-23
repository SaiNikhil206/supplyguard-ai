import { useState } from 'react';
import { Check, Zap } from 'lucide-react';
import { useSimulateDisruption } from '@/api/queries';
import { simulatedEventId } from '@/api/types';
import { ApiError } from '@/api/client';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  SeverityBadge,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { EVENT_ICON } from '../ui';
import { SCENARIO_CHOICES } from './scenarios';

interface Props {
  /** The dialog was opened again: an earlier success message no longer applies. */
  onStart: () => void;
  /** The backend took the event; the page says so and waits for the case. */
  onAccepted: (message: string) => void;
}

/** Admin-only trigger: pick a scenario card in a dialog, POST it, show pending / error / event id. */
export function SimulateDisruption({ onStart, onAccepted }: Props) {
  const [open, setOpen] = useState(false);
  const [scenario, setScenario] = useState(SCENARIO_CHOICES[0].name);
  const mutation = useSimulateDisruption();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      onStart();
      mutation.reset();
    }
  };

  const run = () => {
    onStart();
    mutation.mutate(scenario, {
      onSuccess: (res) => {
        setOpen(false);
        const id = simulatedEventId(res);
        onAccepted(`Disruption event${id ? ` ${id}` : ''} accepted. The new case appears below in a moment.`);
      },
    });
  };

  const error =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : mutation.error
        ? 'Could not start the simulation. Try again.'
        : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>
          <Button data-tour="simulate-disruption">
            <Zap aria-hidden="true" className="h-4 w-4" />
            Simulate Supplier Disruption
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Simulate a supplier disruption</DialogTitle>
            <DialogDescription>SupplyGuard opens a new case for the scenario you pick, finds the affected purchase orders and recommends a recovery for you to approve.</DialogDescription>
          </DialogHeader>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-1.5 text-13 font-medium text-foreground">Scenario</legend>
            {SCENARIO_CHOICES.map((s) => {
              const Icon = EVENT_ICON[s.event_type];
              const selected = scenario === s.name;
              return (
                <label
                  key={s.name}
                  className={cn(
                    'relative flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors',
                    'focus-within:ring-2 focus-within:ring-ring',
                    selected ? 'border-primary bg-accent' : 'border-border bg-card hover:bg-surface-2/60',
                  )}
                >
                  <input
                    type="radio"
                    name="scenario"
                    value={s.name}
                    checked={selected}
                    onChange={() => setScenario(s.name)}
                    className="sr-only"
                  />
                  <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                  <span className="min-w-0 space-y-1.5 pr-5">
                    <span className="block text-sm font-semibold">{s.label}</span>
                    <span className="block text-13 text-muted">{s.description}</span>
                    <SeverityBadge severity={s.severity} />
                  </span>
                  {selected && <Check aria-hidden="true" className="absolute right-3 top-3 h-4 w-4 text-primary" />}
                </label>
              );
            })}
          </fieldset>
          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={run} loading={mutation.isPending}>
              {mutation.isPending ? 'Starting...' : 'Run simulation'}
            </Button>
          </DialogFooter>
        </DialogContent>
    </Dialog>
  );
}
