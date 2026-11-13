// "La tua giornata" as stories (SPEC 5b, B4): which slides to show for a played
// round, from the same numbers as the points screen. Pure: data in, slides out.

import type { RoundView } from '@/features/points/breakdown';
import { labelKind } from '@/features/points/breakdown';

export interface StoryLeague {
  name: string;
  rank: number | null;
  members: number;
}

export type Slide =
  | { kind: 'total'; round: number; points: number; rank: number | null; teams: number | null; provisional: boolean }
  | { kind: 'hero'; athleteId: number; name: string; points: number; captain: boolean }
  | { kind: 'flop'; athleteId: number; name: string; points: number; line: number }
  | { kind: 'jury'; athleteId: number; name: string; code: string; points: number }
  | { kind: 'leagues'; leagues: StoryLeague[] }
  | { kind: 'share'; round: number; points: number; hero: string | null };

export interface StoryInput {
  round: RoundView;
  /** My position in the round's standings, and how many teams played. */
  rank: number | null;
  teams: number | null;
  leagues: StoryLeague[];
  /** How many funny lines the flop slide can pick from. */
  flopLines: number;
}

export function buildStory({ round, rank, teams, leagues, flopLines }: StoryInput): Slide[] {
  const slides: Slide[] = [{ kind: 'total', round: round.number, points: round.points, rank, teams, provisional: round.provisional }];
  const raced = round.athletes.filter((a) => a.started);
  const byTotal = [...raced].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const hero = byTotal[0];
  if (hero && hero.total > 0) {
    slides.push({ kind: 'hero', athleteId: hero.athleteId, name: hero.name, points: hero.total, captain: hero.doubled });
  }
  // The flop: the lowest score, if it is not the hero and something went wrong.
  const flop = byTotal[byTotal.length - 1];
  if (flop && flop !== hero && (flop.total <= 0 || byTotal.length > 1)) {
    // The same flop always gets the same line, so the story does not change on reload.
    slides.push({ kind: 'flop', athleteId: flop.athleteId, name: flop.name, points: flop.total, line: (flop.athleteId + round.number) % Math.max(1, flopLines) });
  }
  // The craziest jury bonus: the one worth the most (first one on a tie).
  let jury: Extract<Slide, { kind: 'jury' }> | null = null;
  for (const a of round.athletes) {
    for (const race of a.races) {
      for (const item of race.items) {
        if (labelKind(item.code, item.points) === 'jury' && (!jury || item.points > jury.points)) {
          jury = { kind: 'jury', athleteId: a.athleteId, name: a.name, code: item.code, points: item.points };
        }
      }
    }
  }
  if (jury) slides.push(jury);
  const ranked = leagues.filter((l) => l.rank !== null);
  if (ranked.length > 0) slides.push({ kind: 'leagues', leagues: ranked.slice(0, 5) });
  slides.push({ kind: 'share', round: round.number, points: round.points, hero: hero && hero.total > 0 ? hero.name : null });
  return slides;
}
