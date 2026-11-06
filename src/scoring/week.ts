import { AUTO_BONUS_POINTS, CAPTAIN_MULTIPLIER } from './constants';
import type { AthleteRaceScore } from './types';

export interface AthleteWeekScore {
  athleteId: string;
  races: AthleteRaceScore[];
  /** DOUBLE bonus (two wins in the same week), 0 if not earned. */
  double: number;
  total: number;
  /** True if the athlete started at least one race this week (DNS does not count). */
  started: boolean;
}

/** Sums an athlete's race scores for one race week and adds the DOUBLE bonus. */
export function scoreAthleteWeek(athleteId: string, raceScores: AthleteRaceScore[]): AthleteWeekScore {
  const races = raceScores.filter((s) => s.athleteId === athleteId);
  const wins = races.filter((s) => s.status === 'OK' && s.rank === 1).length;
  const double = wins >= 2 ? AUTO_BONUS_POINTS.DOUBLE : 0;
  return {
    athleteId,
    races,
    double,
    total: races.reduce((sum, s) => sum + s.total, 0) + double,
    started: races.some((s) => s.status !== 'DNS'),
  };
}

export interface TeamRoundInput {
  athleteIds: string[];
  captainId: string | null;
  weekScores: AthleteWeekScore[];
}

export interface TeamAthleteRoundScore {
  athleteId: string;
  points: number;
  multiplier: number;
  total: number;
}

export interface TeamRoundScore {
  athletes: TeamAthleteRoundScore[];
  /** Athlete whose points were doubled: the captain, if they started at least one race. */
  doubledAthleteId: string | null;
  total: number;
}

/**
 * Team points for one round. The captain's points (bonus and malus included) are
 * doubled. There is no vice-captain (decided by Luca, 06/11/2026): if the captain
 * started no race this week, nobody is doubled.
 */
export function scoreTeamRound(input: TeamRoundInput): TeamRoundScore {
  const byAthlete = new Map(input.weekScores.map((w) => [w.athleteId, w]));
  const captainStarted = input.captainId !== null && byAthlete.get(input.captainId)?.started === true;
  const doubledAthleteId = captainStarted ? input.captainId : null;

  const athletes = input.athleteIds.map((athleteId) => {
    const points = byAthlete.get(athleteId)?.total ?? 0;
    const multiplier = athleteId === doubledAthleteId ? CAPTAIN_MULTIPLIER : 1;
    return { athleteId, points, multiplier, total: points * multiplier };
  });

  return {
    athletes,
    doubledAthleteId,
    total: athletes.reduce((sum, a) => sum + a.total, 0),
  };
}
