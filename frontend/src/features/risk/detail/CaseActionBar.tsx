import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import type { RiskCaseDetail } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/ui';

/** Space kept free below focused elements so the sticky bar never hides them (WCAG 2.4.11). */
export const ACTION_BAR_SCROLL_PADDING = '6rem';

/** Sticky bottom bar with the primary case actions; keeps focused elements scrolled clear of itself. */
export function CaseActionBar({ detail }: { detail: RiskCaseDetail }) {
  const canDecide = useAuth().hasRole('PROCUREMENT_MANAGER');
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.scrollPaddingBottom;
    root.style.scrollPaddingBottom = ACTION_BAR_SCROLL_PADDING;
    return () => {
      root.style.scrollPaddingBottom = prev;
    };
  }, []);

  const id = encodeURIComponent(detail.id);
  const hasRecs = detail.recommendations.length > 0;
  const awaiting = detail.status === 'PENDING_APPROVAL';
  return (
    <div
      role="region"
      aria-label="Case actions"
      data-testid="case-action-bar"
      className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-card px-4 py-3 shadow-[0_-4px_12px_rgb(0_0_0/0.06)] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <div className="flex items-center justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
        <Button asChild variant="secondary">
          <Link to="/what-if">
            <FlaskConical aria-hidden="true" className="mr-1.5 hidden h-4 w-4 sm:block" />
            Simulate what-if
          </Link>
        </Button>
        {hasRecs && (
          <Button asChild>
            <Link to={awaiting ? `/approvals?case=${id}` : `/recommendations?case=${id}`}>
              <ShieldCheck aria-hidden="true" className="mr-1.5 hidden h-4 w-4 sm:block" />
              {!awaiting ? 'Review recommendation' : canDecide ? 'Review and decide' : 'View approval'}
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
