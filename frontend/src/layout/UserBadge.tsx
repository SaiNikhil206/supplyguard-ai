import { Avatar, AvatarFallback } from '@/components/ui';
import { initialsOf } from '@/lib/initials';

export interface UserBadgeProps {
  name?: string;
  tenant?: string;
  role?: string;
}

/** Gradient avatar + name / tenant / role. Used as the user-menu trigger content. */
export function UserBadge({ name, tenant, role }: UserBadgeProps) {
  return (
    <div className="flex items-center gap-2.5" data-testid="user-badge">
      <Avatar className="h-9 w-9 shadow-glow">
        <AvatarFallback aria-hidden="true" className="bg-brand-gradient text-xs font-bold text-white">
          {initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      <div className="hidden text-left leading-tight lg:block">
        <div className="text-sm font-semibold text-foreground">{name ?? 'Guest'}</div>
        <div className="text-xs text-muted">{[tenant, role].filter(Boolean).join(' · ') || 'Not signed in'}</div>
      </div>
    </div>
  );
}
