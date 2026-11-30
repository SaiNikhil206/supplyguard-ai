import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { navItems } from './nav';
import { findActiveAgent, isHubPath } from '@/features/agents/agentNav';

type Crumb = { label: string; to?: string };

/** Agents > Agent > Screen inside agents; Workspace > Section elsewhere. No crumb on the hub (its H1 is the title). */
export function Breadcrumbs() {
  const { pathname } = useLocation();
  if (isHubPath(pathname)) return null;
  const segments = pathname.split('/').filter(Boolean);
  const agent = findActiveAgent(pathname);
  const crumbs: Crumb[] = [];

  if (agent) {
    const screen = agent.sidebar.find((s) => pathname === s.path || pathname.startsWith(`${s.path}/`));
    crumbs.push({ label: 'Agents', to: '/agents' });
    crumbs.push({ label: agent.name, to: screen ? agent.sidebar[0]?.path : undefined });
    if (screen) {
      const deeper = pathname !== screen.path;
      crumbs.push(deeper ? { label: screen.short, to: screen.path } : { label: screen.short });
      if (deeper) crumbs.push({ label: 'Details' });
    }
  } else {
    const section = navItems.find((i) => i.path !== '/' && i.path === `/${segments[0]}`);
    crumbs.push({ label: 'Workspace', to: '/' });
    if (!segments.length) crumbs.push({ label: 'Overview' });
    else if (section) {
      crumbs.push(segments.length > 1 ? { label: section.short, to: section.path } : { label: section.short });
      if (segments.length > 1) crumbs.push({ label: 'Details' });
    } else crumbs.push({ label: 'Not found' });
  }

  return (
    <nav aria-label="Location" className="hidden min-w-0 md:block">
      <ol className="flex items-center gap-1.5 text-sm text-muted">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 && <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
              <li className="truncate">
                {c.to && !last ? (
                  <Link
                    to={c.to}
                    className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className={last ? 'font-medium text-foreground' : undefined}>
                    {c.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
