// Facts on the athlete card (SPEC 5b, A2): only what we know, each as a label and a value.

export interface AthleteBio {
  nation: string;
  birth_date?: string | null;
  height_cm?: number | null;
  skis?: string | null;
  wc_first_season?: number | null;
  wc_wins?: number | null;
  wc_podiums?: number | null;
  wc_best_rank?: number | null;
  crystal_globes?: number | null;
  wsc_medals?: number[] | null;
  owg_medals?: number[] | null;
}

export interface BioLabels {
  age: string;
  born: string;
  nation: string;
  height: string;
  skis: string;
  debut: string;
  wins: string;
  podiums: string;
  best: string;
  globes: string;
  worlds: string;
  olympics: string;
}

/** Age on a given day (YYYY-MM-DD). */
export function ageOn(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0);
}

/** "2007/08" from the season code 2008. */
export const seasonLabel = (code: number) => `${code - 1}/${String(code).slice(2)}`;

/** "🥇 2 · 🥈 1" for gold, silver, bronze counts (empty medals left out). */
export function medalsLabel(medals: number[]): string {
  return ['🥇', '🥈', '🥉']
    .map((m, i) => (medals[i] > 0 ? `${m} ${medals[i]}` : null))
    .filter(Boolean)
    .join(' · ');
}

/** The rows of facts to show, in order; missing data are simply left out. */
export function bioFacts(a: AthleteBio, labels: BioLabels, today: string, formatDate: (iso: string) => string): { label: string; value: string }[] {
  const facts: { label: string; value: string }[] = [];
  const add = (label: string, value: string | null | undefined) => {
    if (value) facts.push({ label, value });
  };
  if (a.birth_date) {
    add(labels.age, String(ageOn(a.birth_date, today)));
    add(labels.born, formatDate(a.birth_date));
  }
  add(labels.nation, a.nation);
  add(labels.height, a.height_cm ? `${a.height_cm} cm` : null);
  add(labels.skis, a.skis);
  add(labels.debut, a.wc_first_season ? seasonLabel(a.wc_first_season) : null);
  // Zero wins or podiums is worth saying once the athlete has a World Cup history.
  const known = a.wc_wins !== null && a.wc_wins !== undefined;
  add(labels.wins, known ? String(a.wc_wins) : null);
  add(labels.podiums, a.wc_podiums !== null && a.wc_podiums !== undefined ? String(a.wc_podiums) : null);
  add(labels.best, a.wc_best_rank ? `${a.wc_best_rank}°` : null);
  add(labels.globes, a.crystal_globes ? String(a.crystal_globes) : null);
  add(labels.worlds, a.wsc_medals ? medalsLabel(a.wsc_medals) : null);
  add(labels.olympics, a.owg_medals ? medalsLabel(a.owg_medals) : null);
  return facts;
}
