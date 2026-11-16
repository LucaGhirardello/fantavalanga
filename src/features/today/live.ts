// Points almost live (SPEC 5b, C2): what today's results mean for my team.

import { CAPTAIN_MULTIPLIER } from '@/scoring';

export interface LiveResult {
  race_id: number;
  athlete_id: number;
  rank: number | null;
  status: string;
  /** Points of the race (null until computed). */
  total: number | null;
}

export interface LiveSummary {
  /** Today's points of my athletes, the captain doubled. */
  points: number;
  /** One of mine won a race: name, points, and whether doubled. */
  winners: { raceId: number; athleteId: number; points: number; captain: boolean }[];
  /** Races worth confetti: my captain won, or one of mine is on the podium. */
  celebrate: number[];
}

export function liveSummary(results: LiveResult[], mine: number[], captainId: number | null): LiveSummary {
  const own = results.filter((r) => mine.includes(r.athlete_id));
  const factor = (id: number) => (id === captainId ? CAPTAIN_MULTIPLIER : 1);
  const points = own.reduce((sum, r) => sum + (r.total ?? 0) * factor(r.athlete_id), 0);
  const winners = own
    // Only once the points are computed (no "vince! +0" in the minute in between).
    .filter((r) => r.status === 'OK' && r.rank === 1 && r.total !== null)
    .map((r) => ({ raceId: r.race_id, athleteId: r.athlete_id, points: r.total ?? 0, captain: r.athlete_id === captainId }));
  const celebrate = [...new Set(own.filter((r) => r.status === 'OK' && r.rank !== null && r.rank <= 3).map((r) => r.race_id))];
  return { points, winners, celebrate };
}
