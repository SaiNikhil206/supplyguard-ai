import type { VerificationStatus } from '@/api/types';
import type { BadgeTone } from '@/components/ui';

export const VERIFICATION_META: Record<VerificationStatus, { label: string; tone: BadgeTone }> = {
  VERIFIED: { label: 'Verified', tone: 'success' },
  MISMATCH: { label: 'Mismatch', tone: 'danger' },
  PENDING: { label: 'Verification pending', tone: 'warning' },
};
