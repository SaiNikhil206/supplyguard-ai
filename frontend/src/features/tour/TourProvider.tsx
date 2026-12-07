import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { listRiskCases } from '@/api/endpoints';
import { useAuth } from '@/auth/AuthProvider';
import { TourContext, tourAutoStartEnabled } from './context';
import { readTourState, writeTourState } from './storage';
import { stepsForRole, type TourStep } from './steps';
import { TourOverlay } from './TourOverlay';
import { TourIntro } from './TourIntro';

const OVERVIEW_TARGET = '[data-tour="overview-kpis"]';

/** Owns tour state, persistence and navigation. Mount once inside the router + auth providers. */
export function TourProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const userId = me?.user.id;
  const role = me?.role;
  const steps = useMemo<TourStep[]>(() => stepsForRole(role), [role]);

  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  // Auto-start shows an intro card first: speech needs a user click before it may play.
  const [intro, setIntro] = useState(false);
  // undefined = not resolved yet, '' = no case available.
  const [caseId, setCaseId] = useState<string | undefined>(undefined);
  const trigger = useRef<HTMLElement | null>(null);
  const autoChecked = useRef<string | null>(null);

  const step = steps[Math.min(index, steps.length - 1)];

  // Resolve the first risk case lazily, only when a step needs one.
  const needsCase = active && step?.route === 'case';
  useEffect(() => {
    if (!needsCase || caseId !== undefined) return;
    let cancelled = false;
    queryClient
      .fetchQuery({ queryKey: ['tour', 'first-case'], queryFn: () => listRiskCases({}), staleTime: 60_000 })
      .then((page) => {
        if (!cancelled) setCaseId(page.results[0]?.id ?? '');
      })
      .catch(() => {
        if (!cancelled) setCaseId('');
      });
    return () => {
      cancelled = true;
    };
  }, [needsCase, caseId, queryClient]);

  let route: string | null = null;
  if (step) {
    if (step.route !== 'case') route = step.route;
    else if (caseId) route = `/risk/${encodeURIComponent(caseId)}`;
    else if (caseId === '') route = '/risk';
  }

  // Navigate to the step's page.
  useEffect(() => {
    if (active && route && pathname !== route) navigate(route);
  }, [active, route, pathname, navigate]);

  // Persist progress.
  useEffect(() => {
    if (active && userId) writeTourState(userId, { status: 'active', step: index });
  }, [active, index, userId]);

  const begin = useCallback((from: number, withIntro = false) => {
    setIntro(withIntro);
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setIndex(from);
    setActive(true);
  }, []);

  const start = useCallback(() => begin(0), [begin]);

  // First login (or an unfinished tour): start once the Overview has rendered.
  useEffect(() => {
    if (!userId || !tourAutoStartEnabled() || autoChecked.current === userId) return;
    const saved = readTourState(userId);
    if (saved && saved.status !== 'active') {
      autoChecked.current = userId;
      return;
    }
    if (pathname !== '/') return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (document.querySelector(OVERVIEW_TARGET) || tries > 30) {
        window.clearInterval(timer);
        autoChecked.current = userId;
        begin(saved ? Math.min(saved.step, steps.length - 1) : 0, true);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [userId, pathname, begin, steps.length]);

  const close = useCallback(
    (status: 'completed' | 'skipped') => {
      if (userId) writeTourState(userId, { status, step: index });
      setActive(false);
    },
    [userId, index],
  );

  const value = useMemo(() => ({ start, active }), [start, active]);

  return (
    <TourContext.Provider value={value}>
      {children}
      {active && intro && (
        <TourIntro onStart={() => setIntro(false)} onSkip={() => close('skipped')} returnFocusTo={trigger} />
      )}
      {active && !intro && step && route !== null && (
        <TourOverlay
          step={step}
          index={index}
          total={steps.length}
          onBack={() => setIndex((i) => Math.max(0, i - 1))}
          onNext={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
          onSkip={() => close('skipped')}
          onFinish={() => close('completed')}
          returnFocusTo={trigger}
        />
      )}
    </TourContext.Provider>
  );
}
