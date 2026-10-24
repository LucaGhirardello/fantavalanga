import type { AutoBonusCode, Discipline, JuryBonusCode, MalusCode } from './types';

/** World Cup points by rank (index 0 = 1st place). See SPEC 3.3. */
export const WORLD_CUP_POINTS = [
  100, 80, 60, 50, 45, 40, 36, 32, 29, 26, 24, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6,
  5, 4, 3, 2, 1,
] as const;

/** At the season finals only the top 15 score base points. */
export const FINALS_MAX_SCORING_RANK = 15;

export const AUTO_BONUS_POINTS: Record<AutoBonusCode, number> = {
  SURPRISE_WIN: 30,
  SURPRISE_PODIUM: 15,
  DOUBLE: 15,
  DOMINATOR: 10,
  BEST_RUN2: 10,
  COMEBACK: 10,
  HOME_HERO: 10,
  FIRST_POINTS: 10,
  PHOTO_FINISH: 5,
};

export const MALUS_POINTS: Record<MalusCode, number> = {
  DSQ: -15,
  DNF: -10,
  DNQ_RUN2: -5,
};

export const JURY_BONUS_POINTS: Record<JuryBonusCode, number> = {
  SHOEY: 15,
  SAMBA: 10,
  ITALIAN_INTERVIEW: 10,
  NO_POLE: 10,
  SNOW_ANGEL: 5,
  PODIUM_JUMP: 5,
  SKIS_UP: 5,
  FAN_GIFT: 5,
  SPECIAL_HELMET: 5,
};

/** Max jury points per athlete per race. */
export const JURY_CAP_PER_RACE = 15;

export const SURPRISE_MIN_BIB = 31;
/** DOMINATOR needs a lead strictly greater than this. */
export const DOMINATOR_MIN_LEAD_MS = 1000;
/** PHOTO_FINISH: 2nd place at this gap or less. */
export const PHOTO_FINISH_MAX_GAP_MS = 50;
export const COMEBACK_MIN_POSITIONS = 10;
export const HOME_NATION = 'ITA';
export const TWO_RUN_DISCIPLINES: readonly Discipline[] = ['SL', 'GS'];

export const CAPTAIN_MULTIPLIER = 2;
/** Penalty for each transfer beyond the free ones. */
export const EXTRA_TRANSFER_PENALTY = -10;
