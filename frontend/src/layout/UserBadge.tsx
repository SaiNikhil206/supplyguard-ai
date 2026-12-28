import { Avatar, AvatarFallback } from '@/components/ui';
import { initialsOf } from '@/lib/initials';

export interface UserBadgeProps {
  name?: string;
  tenant?: string;
  role?: string;
}

/** Avatar + name / tenant / role. Used as the user-menu trigger content. */
export function UserBadge({ name, tenant, role }: UserBadgeProps) {
  return (
    <div className="flex items-center gap-2.5" data-testid="user-badge">
      <Avatar className="h-8 w-8">
        {/* Drawn by CSS: initials are a picture of the person, not words of the button's label (WCAG 2.5.3). */}
        <AvatarFallback
          aria-hidden="true"
          data-initials={initialsOf(name)}
          className="bg-primary text-xs font-semibold text-primary-foreground after:content-[attr(data-initials)]"
        />
      </Avatar>
      <div className="hidden text-left leading-tight lg:block">
        <div className="text-sm font-medium text-foreground">{name ?? 'Guest'}</div>{' '}
        <div className="text-xs text-muted">{[tenant, role].filter(Boolean).join(', ') || 'Not signed in'}</div>
      </div>
    </div>
  );
}
