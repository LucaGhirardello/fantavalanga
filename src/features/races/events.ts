import { dateLocale } from '@/i18n/locale';
// Calendar rows as in the FIS calendar: one per venue in a round, with its races.

export interface EventRace {
  id: number;
  race_date: string;
  location: string;
  country: string;
  is_world_champs: boolean;
  is_finals: boolean;
}

export interface RaceEvent<R extends EventRace> {
  key: string;
  location: string;
  country: string;
  from: string;
  to: string;
  worlds: boolean;
  finals: boolean;
  races: R[];
}

/** Groups a round's races by venue, in the order of their first race. */
export function groupEvents<R extends EventRace>(races: R[]): RaceEvent<R>[] {
  const events: RaceEvent<R>[] = [];
  const sorted = [...races].sort((a, b) => a.race_date.localeCompare(b.race_date) || a.id - b.id);
  for (const race of sorted) {
    let event = events.find((e) => e.location === race.location);
    if (!event) {
      event = {
        key: `${race.location}-${race.race_date}`,
        location: race.location,
        country: race.country,
        from: race.race_date,
        to: race.race_date,
        worlds: race.is_world_champs,
        finals: race.is_finals,
        races: [],
      };
      events.push(event);
    }
    event.races.push(race);
    event.to = race.race_date > event.to ? race.race_date : event.to;
    event.worlds = event.worlds && race.is_world_champs;
    event.finals = event.finals || race.is_finals;
  }
  return events;
}

/** "14 NOV" or "14–15 NOV" or "28 NOV – 1 DIC". */
export function eventDates(from: string, to: string): string {
  const day = (d: string) => Number(d.slice(8, 10));
  const month = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString(dateLocale(), { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
  if (from === to) return `${day(from)} ${month(from)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${day(from)}–${day(to)} ${month(to)}`;
  return `${day(from)} ${month(from)} – ${day(to)} ${month(to)}`;
}
