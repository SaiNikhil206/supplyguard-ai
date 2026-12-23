export type TourStatus = 'active' | 'completed' | 'skipped';
export interface TourState {
  status: TourStatus;
  step: number;
}

const key = (userId: string | number) => `sg.tour.v1.${userId}`;

export function readTourState(userId: string | number): TourState | null {
  try {
    const raw = localStorage.getItem(key(userId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<TourState>;
    if (v && (v.status === 'active' || v.status === 'completed' || v.status === 'skipped')) {
      return { status: v.status, step: Number.isInteger(v.step) && (v.step as number) >= 0 ? (v.step as number) : 0 };
    }
  } catch {
    /* storage unavailable or corrupt: treat as never seen */
  }
  return null;
}

export function writeTourState(userId: string | number, state: TourState): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(state));
  } catch {
    /* storage unavailable: tour still works for this session */
  }
}
