import {
  AUTO_BONUS_POINTS,
  COMEBACK_MIN_POSITIONS,
  DOMINATOR_MIN_LEAD_MS,
  FINALS_MAX_SCORING_RANK,
  HOME_NATION,
  JURY_BONUS_POINTS,
  JURY_CAP_PER_RACE,
  MALUS_POINTS,
  PHOTO_FINISH_MAX_GAP_MS,
  SURPRISE_MIN_BIB,
  TWO_RUN_DISCIPLINES,
  WORLD_CUP_POINTS,
} from './constants';
import type {
  AthleteRaceScore,
  AutoBonusCode,
  JuryBonus,
  Race,
  RaceResult,
  ScoreItem,
} from './types';

/** Base points for a final rank (ties share the points of the rank). */
export function basePoints(rank: number | null, isFinals: boolean): number {
  if (rank === null || rank < 1) return 0;
  if (isFinals && rank > FINALS_MAX_SCORING_RANK) return 0;
  return WORLD_CUP_POINTS[rank - 1] ?? 0;
}

/** Lead of the winner over the next finisher, or null when there is no single winner. */
function winnerLeadMs(results: RaceResult[]): number | null {
  const finishers = results.filter((r) => r.status === 'OK' && r.rank !== null);
  const winners = finishers.filter((r) => r.rank === 1);
  if (winners.length !== 1) return null;
  const others = finishers.filter((r) => r.rank! > 1);
  if (others.length === 0) return null;
  const bestRank = Math.min(...others.map((r) => r.rank!));
  return others.find((r) => r.rank === bestRank)!.gapToWinnerMs;
}

function autoBonuses(race: Race, result: RaceResult, base: number, leadMs: number | null): AutoBonusCode[] {
  const codes: AutoBonusCode[] = [];
  const rank = result.rank!;
  const isTwoRun = TWO_RUN_DISCIPLINES.includes(race.discipline);
  const surpriseBib = result.bib !== null && result.bib >= SURPRISE_MIN_BIB;

  // SURPRISE_WIN and SURPRISE_PODIUM never stack: rank decides which one applies.
  if (surpriseBib && rank === 1) codes.push('SURPRISE_WIN');
  if (surpriseBib && (rank === 2 || rank === 3)) codes.push('SURPRISE_PODIUM');
  if (rank === 1 && leadMs !== null && leadMs > DOMINATOR_MIN_LEAD_MS) codes.push('DOMINATOR');
  if (isTwoRun && result.run2Rank === 1) codes.push('BEST_RUN2');
  if (isTwoRun && result.run1Rank !== null && result.run1Rank - rank >= COMEBACK_MIN_POSITIONS) {
    codes.push('COMEBACK');
  }
  if (rank <= 3 && result.nation === HOME_NATION && race.country === HOME_NATION) {
    codes.push('HOME_HERO');
  }
  if (result.careerFirstPoints && base > 0) codes.push('FIRST_POINTS');
  if (
    rank === 2 &&
    result.gapToWinnerMs !== null &&
    result.gapToWinnerMs <= PHOTO_FINISH_MAX_GAP_MS
  ) {
    codes.push('PHOTO_FINISH');
  }
  return codes;
}

/** Jury bonuses in the given order, trimmed so their sum never exceeds the per-race cap. */
function juryItems(jury: JuryBonus[]): ScoreItem[] {
  const items: ScoreItem[] = [];
  let remaining = JURY_CAP_PER_RACE;
  for (const { code } of jury) {
    const points = Math.min(JURY_BONUS_POINTS[code], remaining);
    if (points <= 0) break;
    items.push({ code, points });
    remaining -= points;
  }
  return items;
}

function scoreResult(
  race: Race,
  result: RaceResult,
  jury: JuryBonus[],
  leadMs: number | null,
): AthleteRaceScore {
  const breakdown: ScoreItem[] = [];
  let base = 0;

  switch (result.status) {
    case 'OK': {
      base = basePoints(result.rank, race.isFinals);
      if (base > 0) breakdown.push({ code: 'BASE', points: base });
      for (const code of autoBonuses(race, result, base, leadMs)) {
        breakdown.push({ code, points: AUTO_BONUS_POINTS[code] });
      }
      // Jury bonuses only count for athletes who reach the finish.
      breakdown.push(...juryItems(jury));
      break;
    }
    case 'DNF':
      if (!result.injuryDnf) breakdown.push({ code: 'DNF', points: MALUS_POINTS.DNF });
      break;
    case 'DSQ':
      breakdown.push({ code: 'DSQ', points: MALUS_POINTS.DSQ });
      break;
    case 'DNQ_RUN2':
      breakdown.push({ code: 'DNQ_RUN2', points: MALUS_POINTS.DNQ_RUN2 });
      break;
    case 'DNS':
      break;
  }

  const extras = breakdown.filter((i) => i.code !== 'BASE');
  const bonus = extras.filter((i) => i.points > 0).reduce((s, i) => s + i.points, 0);
  const malus = extras.filter((i) => i.points < 0).reduce((s, i) => s + i.points, 0);

  return {
    raceId: race.id,
    athleteId: result.athleteId,
    status: result.status,
    rank: result.status === 'OK' ? result.rank : null,
    base,
    bonus,
    malus,
    total: base + bonus + malus,
    breakdown,
  };
}

/**
 * Scores every athlete in a race. Needs the full result list, because some
 * bonuses (DOMINATOR) depend on other athletes' results.
 * Races that are not completed (scheduled or cancelled) give no points.
 */
export function scoreRace(
  race: Race,
  results: RaceResult[],
  jury: JuryBonus[] = [],
): AthleteRaceScore[] {
  if (race.status !== 'completed') return [];
  const leadMs = winnerLeadMs(results);
  return results.map((result) =>
    scoreResult(
      race,
      result,
      jury.filter((j) => j.athleteId === result.athleteId),
      leadMs,
    ),
  );
}
