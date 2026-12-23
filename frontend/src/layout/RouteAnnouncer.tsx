import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { navItems } from './nav';

const APP = 'SupplyGuard AI by EasyStepIn';

/** Page title for a path: longest matching nav item, else a generic name. */
function titleForPath(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname === '/profile') return 'Profile';
  const item = navItems
    .filter((i) => i.path !== '/' && (pathname === i.path || pathname.startsWith(`${i.path}/`)))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return item ? item.label : 'Page not found';
}

/**
 * On client-side navigation: update document.title, announce the page in a polite live region and
 * move focus to <main> (so keyboard users start at the new content, not the sidebar). The first
 * render only sets the title - it must not steal focus on initial load.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState('');
  const first = useRef(true);

  useEffect(() => {
    const title = titleForPath(pathname);
    document.title = `${title} - ${APP}`;
    if (first.current) {
      first.current = false;
      return;
    }
    setMessage(`${title} page`);
    // Leave focus alone while a guided-tour card is open (it manages its own focus).
    if (!document.querySelector('[data-tour-popover]')) document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="route-announcer">
      {message}
    </div>
  );
}
