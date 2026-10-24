export type Discipline = 'SL' | 'GS' | 'SG' | 'DH';
export type RaceStatus = 'scheduled' | 'completed' | 'cancelled';
export type ResultStatus = 'OK' | 'DNF' | 'DNS' | 'DSQ' | 'DNQ_RUN2';

export type AutoBonusCode =
  | 'SURPRISE_WIN'
  | 'SURPRISE_PODIUM'
  | 'DOUBLE'
  | 'DOMINATOR'
  | 'BEST_RUN2'
  | 'COMEBACK'
  | 'HOME_HERO'
  | 'FIRST_POINTS'
  | 'PHOTO_FINISH';

export type MalusCode = 'DSQ' | 'DNF' | 'DNQ_RUN2';

/** Jury bonus codes are defined by the admin in the database (jury_bonus_types). */
export type JuryBonusCode = string;

export type ScoreCode = 'BASE' | AutoBonusCode | MalusCode | JuryBonusCode;

export interface Race {
  id: string;
  discipline: Discipline;
  /** ISO 3166 alpha-3 code of the host country, e.g. 'ITA'. */
  country: string;
  isFinals: boolean;
  status: RaceStatus;
}

/** One athlete's official result in a race, joined with the athlete's nation. */
export interface RaceResult {
  athleteId: string;
  /** ISO 3166 alpha-3 code of the athlete's nation. */
  nation: string;
  bib: number | null;
  /** Final rank; null when the athlete did not finish. */
  rank: number | null;
  status: ResultStatus;
  run1Rank: number | null;
  run2Rank: number | null;
  /** Gap to the winner in milliseconds (0 for the winner). */
  gapToWinnerMs: number | null;
  /** DNF caused by injury: no malus. Set by the admin. */
  injuryDnf: boolean;
  /** First World Cup points of the athlete's career. */
  careerFirstPoints: boolean;
}

export interface JuryBonus {
  athleteId: string;
  code: JuryBonusCode;
  /** Points stored when the bonus was awarded (the catalog may change later). */
  points: number;
}

export interface ScoreItem {
  code: ScoreCode;
  points: number;
}

export interface AthleteRaceScore {
  raceId: string;
  athleteId: string;
  status: ResultStatus;
  rank: number | null;
  base: number;
  bonus: number;
  malus: number;
  total: number;
  breakdown: ScoreItem[];
}
