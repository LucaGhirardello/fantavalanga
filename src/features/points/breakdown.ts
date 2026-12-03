// Builds the "my points" view from the stored scores, with the same rules used to
// compute them (src/scoring), so every number on screen adds up to the team total.

import { AUTO_BONUS_POINTS, MALUS_POINTS } from '@/scoring/constants';
import { scoreAthleteWeek, scoreTeamRound, type AthleteRaceScore, type ResultStatus, type ScoreItem } from '@/scoring';

/** Colour family of a points label (SPEC 5b, B5): position, captain, automatic bonus, jury bonus, malus. */
export type LabelKind = 'position' | 'captain' | 'bonus' | 'jury' | 'malus';

export function labelKind(code: string, points: number): LabelKind {
  if (code === 'BASE') return 'position';
  if (code === 'CAPTAIN') return 'captain';
  if (code in MALUS_POINTS || points < 0) return 'malus';
  if (code in AUTO_BONUS_POINTS) return 'bonus';
  return 'jury';
}

/** Points stay "Provvisorio" until official and for 48 hours after the race day. */
export function isProvisional(raceDate: string, official: boolean, today: string): boolean {
  if (!official) return true;
  const until = new Date(`${raceDate}T00:00:00Z`);
  until.setUTCDate(until.getUTCDate() + 2);
  return today < until.toISOString().slice(0, 10);
}

export interface PointsRound {
  id: number;
  number: number;
}

export interface PointsRace {
  id: number;
  round_id: number;
  race_date: string;
  label: string;
  results_official: boolean;
}

export interface PointsMember {
  athlete_id: number;
  name: string;
  /** FIS nation code, for the flag next to the name. */
  nation?: string;
  from_round: number;
  to_round: number | null;
}

export interface PointsTeamRound {
  round_id: number;
  captain_id: number | null;
  points: number;
}

export interface PointsScore {
  race_id: number;
  athlete_id: number;
  total: number;
  breakdown: ScoreItem[];
  status: string;
  rank: number | null;
}

export interface AthleteRoundView {
  athleteId: number;
  name: string;
  nation?: string;
  role: 'captain' | null;
  doubled: boolean;
  /** Points before the captain multiplier (DOUBLE included). */
  points: number;
  total: number;
  double: number;
  started: boolean;
  races: { raceId: number; label: string; rank: number | null; status: string; total: number; items: ScoreItem[]; provisional: boolean }[];
}

export interface RoundView {
  roundId: number;
  number: number;
  /** Points saved by the last computation (what the standings use). */
  points: number;
  provisional: boolean;
  athletes: AthleteRoundView[];
  /** First and last race day of the block (for its title: no "giornata" since 23/11). */
  from: string;
  to: string;
  /** The team's points race by race, captain doubled (P14: "punti nell'ultima gara"). */
  races: { raceId: number; label: string; date: string; points: number }[];
}

export interface PointsInput {
  rounds: PointsRound[];
  races: PointsRace[];
  members: PointsMember[];
  teamRounds: PointsTeamRound[];
  scores: PointsScore[];
  /** Today in Italy (YYYY-MM-DD), for the 48 hours of "Provvisorio". */
  today?: string;
}

/** Played rounds (with at least one completed race), most recent first. */
export function buildRounds(input: PointsInput): RoundView[] {
  const number = new Map(input.rounds.map((r) => [r.id, r.number]));
  const racesById = new Map(input.races.map((r) => [r.id, r]));

  return input.teamRounds
    .filter((tr) => input.races.some((r) => r.round_id === tr.round_id))
    .map((tr) => {
      const n = number.get(tr.round_id) ?? 0;
      const lineup = input.members.filter(
        (m) => (number.get(m.from_round) ?? 0) <= n && (m.to_round === null || (number.get(m.to_round) ?? 0) > n),
      );
      const roundScores: AthleteRaceScore[] = input.scores
        .filter((s) => racesById.get(s.race_id)?.round_id === tr.round_id)
        .sort((a, b) => racesById.get(a.race_id)!.race_date.localeCompare(racesById.get(b.race_id)!.race_date))
        .map((s) => ({
          raceId: String(s.race_id),
          athleteId: String(s.athlete_id),
          status: s.status as ResultStatus,
          rank: s.rank,
          base: 0,
          bonus: 0,
          malus: 0,
          total: s.total,
          breakdown: s.breakdown,
        }));
      const weeks = lineup.map((m) => scoreAthleteWeek(String(m.athlete_id), roundScores));
      const team = scoreTeamRound({
        athleteIds: lineup.map((m) => String(m.athlete_id)),
        captainId: tr.captain_id === null ? null : String(tr.captain_id),
        weekScores: weeks,
      });

      const athletes = lineup.map((m, i): AthleteRoundView => {
        const week = weeks[i];
        const scored = team.athletes[i];
        return {
          athleteId: m.athlete_id,
          name: m.name,
          nation: m.nation,
          role: m.athlete_id === tr.captain_id ? 'captain' : null,
          doubled: scored.multiplier > 1,
          points: scored.points,
          total: scored.total,
          double: week.double,
          started: week.started,
          races: week.races.map((r) => ({
            raceId: Number(r.raceId),
            label: racesById.get(Number(r.raceId))?.label ?? '',
            rank: r.rank,
            status: r.status,
            total: r.total,
            items: r.breakdown,
            provisional: (() => {
              const race = racesById.get(Number(r.raceId));
              return race ? isProvisional(race.race_date, race.results_official, input.today ?? new Date().toISOString().slice(0, 10)) : false;
            })(),
          })),
        };
      });
      athletes.sort((a, b) => b.total - a.total);

      const dates = input.races.filter((r) => r.round_id === tr.round_id).map((r) => r.race_date).sort();
      const perRace = new Map<number, number>();
      for (const a of athletes) {
        for (const r of a.races) perRace.set(r.raceId, (perRace.get(r.raceId) ?? 0) + r.total * (a.doubled ? 2 : 1));
      }
      const races = [...perRace.entries()]
        .map(([raceId, points]) => ({ raceId, points, label: racesById.get(raceId)?.label ?? '', date: racesById.get(raceId)?.race_date ?? '' }))
        .sort((a, b) => a.date.localeCompare(b.date) || a.raceId - b.raceId);
      return {
        roundId: tr.round_id,
        number: n,
        points: tr.points,
        provisional: input.races.some((r) => r.round_id === tr.round_id && !r.results_official),
        athletes,
        from: dates[0] ?? '',
        to: dates[dates.length - 1] ?? '',
        races,
      };
    })
    .sort((a, b) => b.number - a.number);
}
