import { useRef } from 'react';
import { Check, CircleHelp, LogOut, Moon, PanelLeft, Settings, Sun, UserRound } from 'lucide-react';
import { useSidebarV2 } from './sidebarV2/prefs';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui';
import { UserBadge } from './UserBadge';
import { roleLabel } from './roleLabel';
import { useAuth } from '@/auth/AuthProvider';
import { useTheme } from '@/theme/ThemeProvider';
import { useTour } from '@/features/tour/context';

export function UserMenu() {
  const { me, signOut, hasRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { start } = useTour();
  const [sidebarV2, setSidebarV2] = useSidebarV2();
  const role = me ? roleLabel(me.role) : undefined;
  const restartTour = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        ref={trigger}
        // The name starts with what the button shows (WCAG 2.5.3 Label in Name).
        aria-label={[me?.user.full_name ?? 'Guest', me?.tenant.name, role, 'user menu'].filter(Boolean).join(', ')}
        className="flex items-center rounded-md py-1 pl-1 pr-1 transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring coarse:min-h-11 lg:pr-2"
      >
        <UserBadge name={me?.user.full_name} tenant={me?.tenant.name} role={role} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64"
        onCloseAutoFocus={(e) => {
          if (!restartTour.current) return;
          restartTour.current = false;
          // As in PageHelp: started any earlier, the menu takes the focus back from the tour.
          e.preventDefault();
          trigger.current?.focus();
          start();
        }}
      >
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-semibold">{me?.user.full_name ?? 'Guest'}</div>
          <div className="text-xs text-muted">{me?.user.email}</div>
          <div className="mt-1 text-xs text-muted">{[me?.tenant.name, role].filter(Boolean).join(', ')}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/profile')}>
          <UserRound aria-hidden="true" />
          Profile
        </DropdownMenuItem>
        {hasRole('ADMIN') && (
          <DropdownMenuItem onSelect={() => navigate('/settings')}>
            <Settings aria-hidden="true" />
            Settings
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={toggleTheme}>
          {theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          {theme === 'dark' ? 'Light theme' : 'Dark theme'}
        </DropdownMenuItem>
        <DropdownMenuItem role="menuitemcheckbox" aria-checked={sidebarV2} onSelect={() => setSidebarV2(!sidebarV2)}>
          <PanelLeft aria-hidden="true" />
          <span className="flex-1">Try new sidebar (beta)</span>
          {sidebarV2 && <Check aria-hidden="true" className="text-primary" />}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-semibold text-muted">Help</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => (restartTour.current = true)}>
          <CircleHelp aria-hidden="true" />
          Restart tour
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
