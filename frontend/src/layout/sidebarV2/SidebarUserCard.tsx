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
            'flex h-8 w-8 items-center justify-center rounded-lg text-sidebar-fg transition-[transform,background-color] hover:-translate-y-px hover:bg-accent hover:text-foreground motion-reduce:transition-none motion-reduce:hover:translate-y-0',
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

  const avatar = (
    <Avatar className="h-9 w-9 shrink-0 shadow-glow">
      <AvatarFallback aria-hidden="true" className="bg-primary text-xs font-bold text-white">
        {initialsOf(me?.user.full_name)}
      </AvatarFallback>
    </Avatar>
  );

  if (collapsed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label="Account quick links"
          data-testid="sidebar-user-card"
          className={cn('mx-auto flex rounded-full p-0.5', focusRing)}
        >
          {avatar}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="end" className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="text-sm font-semibold">{name}</div>
            <div className="text-xs text-muted">{[role, me?.tenant.name].filter(Boolean).join(' · ')}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/profile')}>
            <UserRound aria-hidden="true" />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => window.setTimeout(start, 0)}>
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
      className="rounded-2xl border border-sidebar-border bg-card/70 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_8px_20px_-10px_rgba(15,23,42,0.18)] backdrop-blur"
    >
      <div className="flex items-center gap-2.5">
        {avatar}
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-foreground">{name}</div>
          <div className="truncate text-xs text-sidebar-muted">{[role, me?.tenant.name].filter(Boolean).join(' · ') || 'Not signed in'}</div>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between">
        <QuickAction icon={UserRound} label="Profile" onClick={() => navigate('/profile')} />
        <QuickAction icon={CircleHelp} label="Help / Restart tour" onClick={() => window.setTimeout(start, 0)} />
        <QuickAction icon={ThemeIcon} label={themeLabel} onClick={toggleTheme} />
        <QuickAction icon={LogOut} label="Logout" onClick={signOut} />
      </div>
      <div className="mt-2.5 flex items-center gap-2 border-t border-sidebar-border pt-2.5 text-[11px] text-sidebar-muted">
        <LogoMark className="h-5 w-5 rounded-md" />
        <span>by EasyStepIn</span>
      </div>
    </section>
  );
}
