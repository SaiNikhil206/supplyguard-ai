import { lazy, Suspense, useEffect, useState } from 'react';
import { StaticBot } from './bot/StaticBot';
import { DOCK_SIZE } from './botSize';

// Loaded only when the tour opens: three.js stays out of the main bundle.
const GuideBot3D = lazy(() => import('./bot/GuideBot3D'));

function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

interface Props {
  side: 'left' | 'right';
  look: number;
  speaking: boolean;
}

/** Corner dock for the guide bot. Still SVG when motion is reduced or WebGL is missing. */
export function BotDock({ side, look, speaking }: Props) {
  const reduced = usePrefersReducedMotion();
  const [gl] = useState(webglAvailable);
  const animated = !reduced && gl;
  return (
    <div
      data-testid="bot-dock"
      data-side={side}
      aria-hidden="true"
      className={`pointer-events-none fixed bottom-4 z-[48] hidden sm:block ${side === 'left' ? 'left-4' : 'right-4'}`}
      style={{ width: DOCK_SIZE, height: DOCK_SIZE }}
    >
      {animated ? (
        <Suspense fallback={<StaticBot size={DOCK_SIZE} />}>
          <GuideBot3D look={look} speaking={speaking} />
        </Suspense>
      ) : (
        <StaticBot size={DOCK_SIZE} />
      )}
    </div>
  );
}
