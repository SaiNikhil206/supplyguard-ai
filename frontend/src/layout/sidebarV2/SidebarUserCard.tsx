import { useRef } from 'react';
import { CircleHelp, LogOut, Moon, Sun, UserRound, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Avatar,
  AvatarFallback,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui';
import { LogoMark } from '@/components/Logo';
import { initialsOf } from '@/lib/initials';
import { cn } from '@/lib/utils';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { useTour } from '@/features/tour/context';
import { roleLabel } from '../roleLabel';

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar';

function QuickAction({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-md text-sidebar-fg transition-colors hover:bg-surface-2 hover:text-foreground coarse:h-11 coarse:w-11',
            focusRing,
          )}
        >
          <Icon aria-hidden="true" className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  );
}

/** Bottom card of the V2 sidebar: who you are, quick links, and the EasyStepIn mark. */
export function SidebarUserCard({ collapsed = false }: { collapsed?: boolean }) {
  const { me, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { start } = useTour();
  const navigate = useNavigate();
  const role = me ? roleLabel(me.role) : undefined;
  const name = me?.user.full_name ?? 'Guest';
  const themeLabel = theme === 'dark' ? 'Light theme' : 'Dark theme';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;
  const restartTour = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const avatar = (
    <Avatar className="h-8 w-8 shrink-0">
      {/* Drawn by CSS, as in UserBadge: initials are not words of the button's label (WCAG 2.5.3). */}
      <AvatarFallback
        aria-hidden="true"
        data-initials={initialsOf(me?.user.full_name)}
        className="bg-primary text-xs font-semibold text-primary-foreground after:content-[attr(data-initials)]"
      />
    </Avatar>
  );

  if (collapsed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={trigger}
          aria-label="Account quick links"
          data-testid="sidebar-user-card"
          className={cn('mx-auto flex rounded-full p-0.5', focusRing)}
        >
          {avatar}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="right"
          align="end"
          className="w-56"
          onCloseAutoFocus={(e) => {
            if (!restartTour.current) return;
            restartTour.current = false;
            // As in UserMenu: started any earlier, the menu takes the focus back from the tour.
            e.preventDefault();
            trigger.current?.focus();
            start();
          }}
        >
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-semibold">{name}</div>
            <div className="text-xs text-muted">{[role, me?.tenant.name].filter(Boolean).join(', ')}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/profile')}>
            <UserRound aria-hidden="true" />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => (restartTour.current = true)}>
            <CircleHelp aria-hidden="true" />
            Help / Restart tour
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={toggleTheme}>
            <ThemeIcon aria-hidden="true" />
            {themeLabel}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onSelect={signOut}>
            <LogOut aria-hidden="true" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <section
      aria-label="Account"
      data-testid="sidebar-user-card"
      className="rounded-lg border border-border bg-card p-3 shadow-soft"
    >
      <div className="flex items-center gap-2.5">
        {avatar}
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-foreground">{name}</div>
          <div className="truncate text-xs text-sidebar-muted">{[role, me?.tenant.name].filter(Boolean).join(', ') || 'Not signed in'}</div>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between">
        <QuickAction icon={UserRound} label="Profile" onClick={() => navigate('/profile')} />
        <QuickAction icon={CircleHelp} label="Help / Restart tour" onClick={() => window.setTimeout(start, 0)} />
        <QuickAction icon={ThemeIcon} label={themeLabel} onClick={toggleTheme} />
        <QuickAction icon={LogOut} label="Logout" onClick={signOut} />
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-sidebar-border pt-2.5 text-xs text-sidebar-muted">
        <LogoMark className="h-5 w-5 rounded-md" />
        <span>by EasyStepIn</span>
      </div>
    </section>
  );
}
