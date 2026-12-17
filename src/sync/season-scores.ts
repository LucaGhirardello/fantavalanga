// Season-wide scoring: from races, results and jury bonuses to athlete points per
// race and team points per round. Pure: the sync script loads the data and saves
// the output. The rules themselves live in src/scoring.

import {
  scoreAthleteWeek,
  scoreRace,
  scoreTeamRound,
  type AthleteRaceScore,
  type Discipline,
  type Race,
  type RaceResult,
  type RaceStatus,
  type ResultStatus,
} from '@/scoring';

export interface DbRace {
  id: number;
  round_id: number;
  race_date: string;
  discipline: string;
  country: string;
  is_finals: boolean;
  status: string;
  /** Start time (FIS); null while unknown. Needed only for late teams (17/12/2026). */
  start_time?: string | null;
}

export interface DbResult {
  race_id: number;
  athlete_id: number;
  bib: number | null;
  rank: number | null;
  status: string;
  run1_rank: number | null;
  run2_rank: number | null;
  gap_to_winner_ms: number | null;
  injury_dnf: boolean;
}

export interface DbAthlete {
  id: number;
  nation: string;
  had_wc_points_before: boolean;
}

export interface DbJuryBonus {
  race_id: number;
  athlete_id: number;
  code: string;
  points: number;
  created_at: string;
}

export interface DbRound {
  id: number;
  number: number;
}

export interface DbTeam {
  id: number;
  first_round_id: number | null;
  /** Late entry (17/12/2026): joined its first round while running; races starting by then are worth 0. */
  late_lock_at?: string | null;
}

export interface DbTeamMember {
  team_id: number;
  athlete_id: number;
  from_round: number;
  to_round: number | null;
}

export interface DbTeamRound {
  team_id: number;
  round_id: number;
  captain_id: number | null;
  vice_id: number | null;
}

export interface SeasonData {
  races: DbRace[];
  results: DbResult[];
  athletes: DbAthlete[];
  jury: DbJuryBonus[];
  rounds: DbRound[];
  teams: DbTeam[];
  members: DbTeamMember[];
  teamRounds: DbTeamRound[];
}

export interface AthleteScoreRow {
  race_id: number;
  athlete_id: number;
  base: number;
  bonus: number;
  malus: number;
  total: number;
  breakdown: { code: string; points: number }[];
}

export interface TeamRoundRow {
  team_id: number;
  round_id: number;
  captain_id: number | null;
  vice_id: number | null;
  points: number;
}

const byDate = (a: DbRace, b: DbRace) => a.race_date.localeCompare(b.race_date) || a.id - b.id;

/** Races that give points: completed and with at least one result. */
function scoredRaces(data: SeasonData): DbRace[] {
  const withResults = new Set(data.results.map((r) => r.race_id));
  return data.races.filter((r) => r.status === 'completed' && withResults.has(r.id)).sort(byDate);
}

export function computeAthleteScores(data: SeasonData): AthleteRaceScore[] {
  const athletes = new Map(data.athletes.map((a) => [a.id, a]));
  // FIRST_POINTS: only in the first race where a newcomer gets into the points.
  const firstPointsTaken = new Set<number>();
  const scores: AthleteRaceScore[] = [];

  for (const race of scoredRaces(data)) {
    const raceResults = data.results.filter((r) => r.race_id === race.id);
    const results: RaceResult[] = raceResults.map((r) => {
      const athlete = athletes.get(r.athlete_id);
      const newcomer =
        athlete !== undefined && !athlete.had_wc_points_before && !firstPointsTaken.has(r.athlete_id);
      return {
        athleteId: String(r.athlete_id),
        nation: athlete?.nation ?? '',
        bib: r.bib,
        rank: r.rank,
        status: r.status as ResultStatus,
        run1Rank: r.run1_rank,
        run2Rank: r.run2_rank,
        gapToWinnerMs: r.gap_to_winner_ms,
        injuryDnf: r.injury_dnf,
        careerFirstPoints: newcomer,
      };
    });
    const scoringRace: Race = {
      id: String(race.id),
      discipline: race.discipline as Discipline,
      country: race.country,
      isFinals: race.is_finals,
      status: race.status as RaceStatus,
    };
    const jury = data.jury
      .filter((j) => j.race_id === race.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((j) => ({ athleteId: String(j.athlete_id), code: j.code, points: j.points }));

    for (const score of scoreRace(scoringRace, results, jury)) {
      if (score.base > 0) firstPointsTaken.add(Number(score.athleteId));
      scores.push(score);
    }
  }
  return scores;
}

export function toAthleteScoreRows(scores: AthleteRaceScore[]): AthleteScoreRow[] {
  return scores.map((s) => ({
    race_id: Number(s.raceId),
    athlete_id: Number(s.athleteId),
    base: s.base,
    bonus: s.bonus,
    malus: s.malus,
    total: s.total,
    breakdown: s.breakdown,
  }));
}

/**
 * Team points for every round with scored races, from each team's first round on.
 * `onlyRounds`: just these rounds (the automatic imports recompute the recent ones).
 * Members, captains and scores are grouped first, so the work grows with the number of
 * teams, not with teams × all lineups (thousands of teams at the launch, L5).
 */
/** 10:00 Italian time of a date, as a timestamp (CET in winter, CEST otherwise). */
export function romeTenOClock(date: string): number {
  for (const offset of ['+01:00', '+02:00']) {
    const t = Date.parse(`${date}T10:00:00${offset}`);
    const hour = new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hour12: false });
    if (hour === '10') return t;
  }
  return Date.parse(`${date}T09:00:00Z`);
}

export function computeTeamRounds(data: SeasonData, scores: AthleteRaceScore[], onlyRounds?: Set<number>): TeamRoundRow[] {
  const roundNumber = new Map(data.rounds.map((r) => [r.id, r.number]));
  const raceRound = new Map(data.races.map((r) => [String(r.id), r.round_id]));
  // Same estimate as the database (race_start_at): 10:00 Italian time while the FIS time is unknown.
  const raceStart = new Map(
    data.races.map((r) => [String(r.id), r.start_time ? Date.parse(r.start_time) : romeTenOClock(r.race_date)]),
  );
  const playedRounds = [...new Set(scoredRaces(data).map((r) => r.round_id))]
    .filter((id) => !onlyRounds || onlyRounds.has(id))
    .sort((a, b) => roundNumber.get(a)! - roundNumber.get(b)!);

  const group = <T, K>(list: T[], key: (x: T) => K) => {
    const map = new Map<K, T[]>();
    for (const x of list) {
      const k = key(x);
      const arr = map.get(k);
      if (arr) arr.push(x);
      else map.set(k, [x]);
    }
    return map;
  };
  const membersByTeam = group(data.members, (m) => m.team_id);
  const choicesByTeam = group(data.teamRounds, (tr) => tr.team_id);
  for (const list of choicesByTeam.values()) list.sort((a, b) => roundNumber.get(b.round_id)! - roundNumber.get(a.round_id)!);
  const scoresByRound = group(scores, (s) => raceRound.get(s.raceId));

  const rows: TeamRoundRow[] = [];
  for (const team of data.teams) {
    if (team.first_round_id === null) continue;
    const first = roundNumber.get(team.first_round_id)!;
    const members = membersByTeam.get(team.id) ?? [];
    const choices = choicesByTeam.get(team.id) ?? [];
    for (const roundId of playedRounds) {
      const n = roundNumber.get(roundId)!;
      if (n < first) continue;

      const lineup = members
        .filter((m) => roundNumber.get(m.from_round)! <= n && (m.to_round === null || roundNumber.get(m.to_round)! > n))
        .map((m) => String(m.athlete_id));

      // The captain carries over from the latest round that set it (choices: newest first).
      const choice = choices.find((tr) => roundNumber.get(tr.round_id)! <= n);

      // A team that joined its first round while running scores only the races after its lock.
      const lateLock = roundId === team.first_round_id && team.late_lock_at ? Date.parse(team.late_lock_at) : null;
      const allScores = scoresByRound.get(roundId) ?? [];
      const roundScores = lateLock === null ? allScores : allScores.filter((s) => raceStart.get(s.raceId)! > lateLock);
      const result = scoreTeamRound({
        athleteIds: lineup,
        captainId: choice?.captain_id != null ? String(choice.captain_id) : null,
        weekScores: lineup.map((id) => scoreAthleteWeek(id, roundScores)),
      });
      rows.push({
        team_id: team.id,
        round_id: roundId,
        captain_id: choice?.captain_id ?? null,
        vice_id: null, // no vice-captain since 06/11/2026
        points: result.total,
      });
    }
  }
  return rows;
}
