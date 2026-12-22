import { useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react';
import { Button, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui';
import { BRAND_NAME, LogoMark, Wordmark } from '@/components/Logo';
import { cn } from '@/lib/utils';
import { useTheme } from '@/theme/ThemeProvider';
import { SidebarNav } from './SidebarNav';
import { SidebarNavV2 } from './SidebarNavV2';
import { SidebarUserCard } from './sidebarV2/SidebarUserCard';
import { useSidebarV2 } from './sidebarV2/prefs';
import { Breadcrumbs } from './Breadcrumbs';
import { UserMenu } from './UserMenu';
import { ErpStatusPill } from './ErpStatusPill';
import { RouteAnnouncer } from './RouteAnnouncer';
import { DemoBanner, PageHelp, TourProvider } from '@/features/tour';

const COLLAPSE_KEY = 'sg.sidebar.collapsed';

function readCollapsed(): boolean {
  try {
    const stored = localStorage.getItem(COLLAPSE_KEY);
    if (stored === '1' || stored === '0') return stored === '1';
  } catch {
    /* storage unavailable */
  }
  // No saved choice: narrow desktop windows start with the icon rail so data tables keep their width.
  return typeof window !== 'undefined' && window.innerWidth >= 768 && window.innerWidth < 1200;
}

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <div
      className={cn('flex h-16 items-center gap-2.5 px-5', collapsed && 'justify-center px-0')}
      {...(collapsed ? { role: 'img', 'aria-label': BRAND_NAME } : {})}
    >
      <LogoMark />
      {!collapsed && (
        <div className="min-w-0">
          <Wordmark className="block" />
          <p className="whitespace-nowrap text-xs leading-tight text-sidebar-muted">by EasyStepIn</p>
        </div>
      )}
    </div>
  );
}

/** One short fade of the page content when the route changes. No `key`, so nothing remounts. */
function usePageFade() {
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(pathname);
  useLayoutEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const el = ref.current;
    if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }, [pathname]);
  return ref;
}

export function AppShell() {
  const pageRef = usePageFade();
  // Phones: detail pages show a back link and a compact ERP dot; other pages show the brand.
  const onDetailPage = /^\/(risk|suppliers)\/./.test(useLocation().pathname);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const { theme, toggleTheme } = useTheme();
  const [v2] = useSidebarV2();

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* storage unavailable */
      }
      return !c;
    });

  return (
    <TourProvider>
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main"
        onClick={(e) => {
          // Move focus explicitly: a hash jump alone does not always focus the target (and a SPA router may ignore it).
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        Skip to main content
      </a>

      <RouteAnnouncer />

      {/* Desktop sidebar */}
      <aside
        aria-label="Sidebar"
        data-collapsed={collapsed}
        data-sidebar-version={v2 ? 'v2' : 'v1'}
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border text-sidebar-fg transition-[width] duration-200 motion-reduce:transition-none md:flex',
          'bg-sidebar',
          collapsed ? 'w-[4.5rem]' : 'w-64',
        )}
      >
        <Brand collapsed={collapsed} />
        <div className="flex-1 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {v2 ? <SidebarNavV2 collapsed={collapsed} /> : <SidebarNav collapsed={collapsed} />}
        </div>
        <div className="flex flex-col gap-2 border-t border-sidebar-border p-3">
          {v2 && <SidebarUserCard collapsed={collapsed} />}
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
            className={cn(
              'h-9 w-full justify-start gap-2.5 px-2 text-sm text-sidebar-fg hover:bg-foreground/5 coarse:h-11',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? <PanelLeftOpen aria-hidden="true" strokeWidth={1.8} className="mx-[3px] h-[18px] w-[18px]" /> : <PanelLeftClose aria-hidden="true" strokeWidth={1.8} className="mx-[3px] h-[18px] w-[18px]" />}
            {!collapsed && <span>Collapse</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile nav */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-72 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-fg [&>button]:text-sidebar-fg"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Main navigation menu</SheetDescription>
          <Brand />
          <div className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {v2 ? (
              <SidebarNavV2 label="Mobile" onNavigate={() => setMobileOpen(false)} />
            ) : (
              <SidebarNav label="Mobile" onNavigate={() => setMobileOpen(false)} />
            )}
          </div>
          {v2 && (
            <div className="border-t border-sidebar-border p-3">
              <SidebarUserCard />
            </div>
          )}
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <DemoBanner />
        <header className="sticky top-0 z-30 flex h-16 items-center gap-1 sm:gap-2 border-b border-border bg-background/85 px-4 backdrop-blur-md md:px-8">
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
          >
            <Menu aria-hidden="true" className="h-5 w-5" />
          </Button>
          {!onDetailPage && (
            <div className="flex min-w-0 items-center gap-2 sm:hidden" data-testid="header-brand">
              <LogoMark className="h-8 w-8" />
              {/* Emblem only on very narrow phones; the name stays readable to screen readers. */}
              <Wordmark className="sr-only whitespace-nowrap text-sm min-[375px]:not-sr-only" />
            </div>
          )}
          <Breadcrumbs />
          <div className={cn('ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1', onDetailPage && 'max-sm:flex-1 max-sm:shrink max-sm:justify-end')}>
            <span className={cn('flex sm:mr-1', onDetailPage && 'max-sm:mr-auto')}>
              <ErpStatusPill compact={onDetailPage} />
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="hidden sm:inline-flex"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" className="h-[18px] w-[18px]" /> : <Moon aria-hidden="true" className="h-[18px] w-[18px]" />}
            </Button>
            <PageHelp />
            <span aria-hidden="true" className="mx-2 hidden h-6 w-px bg-border sm:block" />
            <UserMenu />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 focus:outline-none md:px-6 lg:px-8 lg:py-7">
          <div ref={pageRef} className="mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
        <footer className="px-4 pb-6 text-xs text-muted md:px-6 lg:px-8">
          Built by EasyStepIn. © {new Date().getFullYear()} EasyStepIn
        </footer>
      </div>
    </div>
    </TourProvider>
  );
}
