import { Fragment } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCrumbLabelValue } from './crumbLabel';
import { navItems } from './nav';

type Crumb = { label: string; to?: string };

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/**
 * Workspace > Section (> name of the record on a nested URL). Profile has its own crumb.
 * Below `md` only the current section shows, or on a nested page a back link to the parent section.
 */
export function Breadcrumbs() {
  const { pathname } = useLocation();
  const named = useCrumbLabelValue();
  const segments = pathname.split('/').filter(Boolean);
  const crumbs: Crumb[] = [{ label: 'Workspace', to: '/' }];
  let nested = false;

  if (!segments.length) {
    crumbs.push({ label: 'Overview' });
  } else if (segments[0] === 'profile') {
    crumbs.push({ label: 'Profile' });
  } else {
    // Longest matching nav path wins (/admin/ai-usage before /admin).
    const section = navItems
      .filter((i) => i.path !== '/' && (pathname === i.path || pathname.startsWith(`${i.path}/`)))
      .sort((a, b) => b.path.length - a.path.length)[0];
    if (section) {
      nested = pathname !== section.path && pathname !== `${section.path}/`;
      crumbs.push(nested ? { label: section.short, to: section.path } : { label: section.short });
      if (nested) crumbs.push({ label: named ?? safeDecode(segments[segments.length - 1]) });
    } else {
      crumbs.push({ label: 'Not found' });
    }
  }

  return (
    <nav aria-label="Location" className={cn('min-w-0', !nested && 'hidden sm:block')}>
      <ol className="flex min-w-0 items-center gap-1.5 text-sm text-muted">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          const parent = nested && i === crumbs.length - 2;
          // Phones keep one item: the parent (as a back link) on nested pages, else the current page.
          const onPhone = nested ? parent : last;
          return (
            <Fragment key={`${c.label}-${i}`}>
              {i > 0 && <ChevronRight aria-hidden="true" className="hidden h-3.5 w-3.5 shrink-0 text-border-strong md:block" />}
              <li
                // The phone back link may wrap to two lines, so it is never cut off.
                className={cn('min-w-0', parent ? 'leading-tight max-[374px]:text-13 md:shrink-0 md:truncate' : cn('truncate', !last && 'shrink-0'), !onPhone && 'hidden md:block', c.to && !last && '-my-1 py-1')}
              >
                {c.to && !last ? (
                  <Link
                    to={c.to}
                    className="-my-1 flex w-fit items-center gap-1 rounded-sm py-1 max-[374px]:gap-0.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11"
                  >
                    {parent && <ChevronLeft aria-hidden="true" className="h-4 w-4 md:hidden" />}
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
