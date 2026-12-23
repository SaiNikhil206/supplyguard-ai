import { useState } from 'react';
import { Outlet } from 'react-router-dom';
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
          <p className="whitespace-nowrap text-[11px] leading-tight text-sidebar-muted">by EasyStepIn</p>
        </div>
      )}
    </div>
  );
}

export function AppShell() {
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
          v2
            ? 'bg-sidebar/85 shadow-[1px_0_0_hsl(var(--sidebar-border)),6px_0_16px_-8px_rgba(15,23,42,0.10),20px_0_40px_-20px_rgba(15,23,42,0.14)] backdrop-blur-xl supports-[not(backdrop-filter)]:bg-sidebar'
            : 'bg-sidebar bg-sidebar-gradient',
          collapsed ? 'w-[4.5rem]' : v2 ? 'w-72' : 'w-64',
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
              'w-full justify-start rounded-xl text-sidebar-fg hover:bg-accent hover:text-foreground dark:hover:bg-white/10',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? <PanelLeftOpen aria-hidden="true" className="h-4 w-4" /> : <PanelLeftClose aria-hidden="true" className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </Button>
        </div>
      </aside>

      {/* Mobile nav */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className={cn(
            'w-72 gap-0 border-sidebar-border p-0 text-sidebar-fg [&>button]:text-sidebar-fg',
            v2 ? 'bg-sidebar/90 backdrop-blur-xl' : 'bg-sidebar bg-sidebar-gradient',
          )}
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
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-card/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-card/70">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
          >
            <Menu aria-hidden="true" className="h-5 w-5" />
          </Button>
          <Breadcrumbs />
          <div className="ml-auto flex items-center gap-2">
            <ErpStatusPill />
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 rounded-full"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
            </Button>
            <PageHelp />
            <UserMenu />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 p-4 focus:outline-none sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-border px-4 py-3 text-xs text-muted sm:px-6 lg:px-8">
          Built by EasyStepIn · © {new Date().getFullYear()} EasyStepIn
        </footer>
      </div>
    </div>
    </TourProvider>
  );
}
