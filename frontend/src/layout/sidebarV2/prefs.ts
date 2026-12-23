import { useCallback, useState, useSyncExternalStore } from 'react';
import { config } from '@/config';
import { useAuth } from '@/auth/AuthProvider';

/* ---- Which sidebar? (per user, localStorage, default from VITE_SIDEBAR_V2) ---- */

const VERSION_KEY = 'sg.sidebar.v2';
const listeners = new Set<() => void>();

const keyFor = (base: string, userId?: string) => `${base}:${userId ?? 'anon'}`;

let storageBroken = false;
const memory = new Map<string, string>();

function safeGet(key: string): string | null {
  if (!storageBroken) {
    try {
      return localStorage.getItem(key);
    } catch {
      storageBroken = true;
    }
  }
  return memory.get(key) ?? null;
}
function safeSet(key: string, value: string) {
  if (!storageBroken) {
    try {
      localStorage.setItem(key, value);
      return;
    } catch {
      storageBroken = true;
    }
  }
  /* storage unavailable: the choice lasts for this page view only */
  memory.set(key, value);
}

function readV2(userId?: string): boolean {
  const stored = safeGet(keyFor(VERSION_KEY, userId));
  if (stored === '1' || stored === '0') return stored === '1';
  return config.sidebarV2;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', cb);
  };
}

/** Current sidebar version for the signed-in user plus a setter; switching re-renders at once (no reload). */
export function useSidebarV2(): [boolean, (on: boolean) => void] {
  const { me } = useAuth();
  const userId = me?.user.id;
  const enabled = useSyncExternalStore(
    subscribe,
    () => readV2(userId),
    () => config.sidebarV2,
  );
  const setEnabled = useCallback(
    (on: boolean) => {
      const key = keyFor(VERSION_KEY, userId);
      safeSet(key, on ? '1' : '0');
      listeners.forEach((l) => l());
    },
    [userId],
  );
  return [enabled, setEnabled];
}

/* ---- Small persisted state (groups open/closed, pins), keyed per user ---- */

export function usePersistedState<T>(
  base: string,
  initial: T,
  isValid: (v: unknown) => v is T,
): [T, (next: T | ((prev: T) => T)) => void] {
  const { me } = useAuth();
  const key = keyFor(base, me?.user.id);
  const [value, setValue] = useState<T>(() => {
    const raw = safeGet(key);
    if (raw) {
      try {
        const parsed: unknown = JSON.parse(raw);
        if (isValid(parsed)) return parsed;
      } catch {
        /* corrupt value: fall back to the default */
      }
    }
    return initial;
  });
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        safeSet(key, JSON.stringify(v));
        return v;
      });
    },
    [key],
  );
  return [value, set];
}

export const GROUPS_KEY = 'sg.sidebar.v2.groups';
export const PINS_KEY = 'sg.sidebar.v2.pins';

export const isBoolRecord = (v: unknown): v is Record<string, boolean> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === 'boolean');
export const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
