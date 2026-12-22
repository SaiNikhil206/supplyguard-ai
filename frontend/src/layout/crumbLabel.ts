import { useEffect, useSyncExternalStore } from 'react';

/** Tiny store for the name of the last breadcrumb. A page names it; the header reads it. */
let current: string | undefined;
const listeners = new Set<() => void>();

function set(next: string | undefined) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call from a detail page with the record's real name; cleared on unmount. */
export function useCrumbLabel(label?: string): void {
  useEffect(() => {
    if (!label) return;
    set(label);
    return () => {
      // Only clear our own label: the next page may already have set one.
      if (current === label) set(undefined);
    };
  }, [label]);
}

export const useCrumbLabelValue = () => useSyncExternalStore(subscribe, () => current);
