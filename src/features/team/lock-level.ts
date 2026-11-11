// Lock countdown levels (SPEC 5b, B2), kept apart to be tested.

export const DAY = 86_400_000;

export type LockLevel = 'normal' | 'soon' | 'last' | 'locked';

/** Normal over 24 hours, orange under 24, red in the last hour (B2). */
export function lockLevel(msLeft: number): LockLevel {
  if (msLeft <= 0) return 'locked';
  if (msLeft <= 3_600_000) return 'last';
  if (msLeft <= DAY) return 'soon';
  return 'normal';
}

/** Days, hours and minutes left, for the middle of the ring. */
export function ringParts(msLeft: number): { days: number; hours: number; minutes: number } {
  const minutes = Math.max(0, Math.floor(msLeft / 60_000));
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
}
