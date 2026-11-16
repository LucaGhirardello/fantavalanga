// Which push notifications to send now (SPEC 5b, F1). Pure: data in, messages out.
// Rules decided by Luca:
//   * at most 2 a day (lock reminder and results); "about to start" does not count;
//   * nothing from 23 to 8 (Italian time), except the lock reminder;
//   * one switch per type; "about to start" is off by default;
//   * the evening before the lock (Luca, 16/11): "you can still change an athlete", only
//     to teams that have not used their weekly change yet (or still have unlimited
//     changes); same switch as the lock reminder, counts in the limit, never at night.
//     At 19:00 Italian time: evenings (about 19-21) are when people open sport and game
//     notifications most (vendor studies: Airship/NBC Sports, Batch 2024-25); if that
//     evening is missed (round not open yet, no import), the morning of the lock.

import { strings } from '@/constants/strings';
import { CAPTAIN_MULTIPLIER } from '@/scoring';

const t = strings.push;
const ROME = 'Europe/Rome';
const MINUTE = 60_000;
export const DAILY_LIMIT = 2;
/** The lock reminder goes out in the first import less than 90 minutes before the lock. */
export const LOCK_WINDOW_MIN = 90;
/** The "you still have your change" reminder: from this hour (Italian time) of the evening before the lock. */
export const EVE_HOUR = 19;

export type PushKind = 'lock' | 'results' | 'start';
/** Opens the Team tab directly in the editor (src/app/(tabs)/index.tsx reads "cambia"). */
export const EDIT_URL = '/?cambia=1';

export interface PushPrefs {
  lock: boolean;
  results: boolean;
  start: boolean;
}

export interface PushUser {
  userId: string;
  prefs: PushPrefs;
  teamName: string;
  /** First round the team plays (number), null before its first save. */
  firstRound: number | null;
  /** Lineup of the round being played today (athlete ids), and its captain. */
  lineup: number[];
  captainId: number | null;
  /** New athletes in the lineup of each round (round number → how many): changes used. */
  changes: Record<number, number>;
  /** Lock and results notifications already sent today (Italian date). */
  sentToday: number;
  /** "kind:ref" of everything already sent. */
  sent: Set<string>;
}

export interface PushRound {
  id: number;
  number: number;
  lock_at: string | null;
}

export interface PushRace {
  id: number;
  round_number: number;
  race_date: string;
  start_time: string | null;
  location: string;
  discipline: string;
  gender: string;
  status: string;
}

export interface PushData {
  now: number;
  rounds: PushRound[];
  /** Races of yesterday and today (Italian dates). */
  races: PushRace[];
  startList: { race_id: number; athlete_id: number; bib: number }[];
  results: { race_id: number; athlete_id: number; rank: number | null; status: string; total: number | null }[];
  athletes: Map<number, { first_name: string; last_name: string }>;
  users: PushUser[];
}

export interface PushMessage {
  userId: string;
  kind: PushKind;
  ref: string;
  title: string;
  body: string;
  url: string;
}

export const romeDate = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: ROME });
const romeHour = (ms: number) => Number(new Date(ms).toLocaleString('en-GB', { timeZone: ROME, hour: '2-digit', hour12: false }));
const romeClock = (ms: number) => new Date(ms).toLocaleTimeString('it-IT', { timeZone: ROME, hour: '2-digit', minute: '2-digit' });
const romeWeekday = (ms: number) => new Date(ms).toLocaleDateString('it-IT', { timeZone: ROME, weekday: 'short' }).replace('.', '');
export const isQuiet = (ms: number) => {
  const h = romeHour(ms) % 24;
  return h >= 23 || h < 8;
};

/** The last race day (today or yesterday) whose races are all finished with points. */
function finishedDay(data: PushData): string | null {
  const today = romeDate(data.now);
  const days = [...new Set(data.races.map((r) => r.race_date))].filter((d) => d <= today).sort().reverse();
  for (const day of days) {
    const races = data.races.filter((r) => r.race_date === day && r.status !== 'cancelled');
    if (races.length === 0) continue;
    const done = races.every((r) => r.status === 'completed' && data.results.some((x) => x.race_id === r.id && x.total !== null));
    return done ? day : null;
  }
  return null;
}

export function planPushes(data: PushData): PushMessage[] {
  const out: PushMessage[] = [];
  const quiet = isQuiet(data.now);
  const name = (id: number) => {
    const a = data.athletes.get(id);
    return a ? `${a.first_name} ${a.last_name}` : '';
  };

  // Lock reminder: the round about to lock.
  const locking = data.rounds.find((r) => {
    if (!r.lock_at) return false;
    const left = Date.parse(r.lock_at) - data.now;
    return left > 0 && left <= LOCK_WINDOW_MIN * MINUTE;
  });
  // "You still have your change": from 19:00 of the evening before the lock day (or on
  // the lock day itself, if missed), not in the last 90 minutes (the lock reminder goes
  // out then), and only once the round is open (the previous round's races are over).
  const today = romeDate(data.now);
  const eve = data.rounds.find((r) => {
    if (!r.lock_at) return false;
    const lock = Date.parse(r.lock_at);
    if (lock - data.now <= LOCK_WINDOW_MIN * MINUTE) return false;
    const evening = today === romeDate(lock - 24 * 60 * MINUTE) && romeHour(data.now) >= EVE_HOUR;
    const lockDay = today === romeDate(lock);
    const open = !data.races.some((x) => x.round_number < r.number && x.race_date >= today && x.status !== 'cancelled');
    return (evening || lockDay) && open;
  });
  const day = finishedDay(data);
  const dayRaces = day ? data.races.filter((r) => r.race_date === day && r.status !== 'cancelled') : [];

  for (const user of data.users) {
    let count = user.sentToday;
    const push = (kind: PushKind, ref: string, title: string, body: string, url = '/') => {
      if (user.sent.has(`${kind}:${ref}`)) return;
      if (kind !== 'start' && count >= DAILY_LIMIT) return;
      if (kind !== 'lock' && quiet) return;
      if (kind !== 'start') count++;
      out.push({ userId: user.userId, kind, ref, title, body, url });
    };

    if (locking && user.prefs.lock) {
      push('lock', `round:${locking.id}`, t.lockTitle(locking.number, romeClock(Date.parse(locking.lock_at!))), t.lockBody);
    }

    if (eve && user.prefs.lock && !quiet) {
      const lockAt = Date.parse(eve.lock_at!);
      const when = t.eveWhen(romeWeekday(lockAt), romeClock(lockAt));
      // Before the team's first round (or before its first save): unlimited changes.
      const unlimited = user.firstRound === null || eve.number <= user.firstRound;
      // A tap opens the team editor straight away (the round is still open).
      if (unlimited) push('lock', `eve:${eve.id}`, t.eveFreeTitle(eve.number), t.eveFreeBody(when), EDIT_URL);
      else if ((user.changes[eve.number] ?? 0) === 0) push('lock', `eve:${eve.id}`, t.eveTitle(eve.number), t.eveBody(when), EDIT_URL);
    }

    const playing = (round: number) => user.firstRound !== null && round >= user.firstRound && user.lineup.length > 0;

    if (day && user.prefs.results && dayRaces.some((r) => playing(r.round_number))) {
      const ids = new Set(dayRaces.map((r) => r.id));
      const mine = data.results.filter((r) => ids.has(r.race_id) && user.lineup.includes(r.athlete_id));
      const factor = (id: number) => (id === user.captainId ? CAPTAIN_MULTIPLIER : 1);
      const points = mine.reduce((sum, r) => sum + (r.total ?? 0) * factor(r.athlete_id), 0);
      const best = [...mine].sort((a, b) => (b.total ?? 0) * factor(b.athlete_id) - (a.total ?? 0) * factor(a.athlete_id))[0];
      const winner = mine.find((r) => r.status === 'OK' && r.rank === 1);
      const body = winner
        ? t.resultsWinner(name(winner.athlete_id), (winner.total ?? 0) * factor(winner.athlete_id))
        : best && (best.total ?? 0) > 0
          ? t.resultsBest(name(best.athlete_id), (best.total ?? 0) * factor(best.athlete_id))
          : t.resultsNone;
      push('results', `day:${day}`, t.resultsTitle(user.teamName, points), body, '/story');
    }

    if (user.prefs.start && !quiet) {
      for (const race of data.races) {
        if (race.race_date !== romeDate(data.now) || race.status !== 'scheduled' || !race.start_time || !playing(race.round_number)) continue;
        for (const entry of data.startList) {
          if (entry.race_id !== race.id || !user.lineup.includes(entry.athlete_id)) continue;
          if (data.results.some((r) => r.race_id === race.id && r.athlete_id === entry.athlete_id)) continue;
          // About one minute per bib, as in the "Oggi" card (always "circa").
          const minutes = Math.round((Date.parse(race.start_time) + (entry.bib - 1) * MINUTE - data.now) / MINUTE);
          if (minutes < 2 || minutes > 8) continue;
          const discipline = strings.disciplines[race.discipline as keyof typeof strings.disciplines] ?? race.discipline;
          push('start', `start:${race.id}:${entry.athlete_id}`, t.startTitle(minutes, name(entry.athlete_id)), t.startBody(entry.bib, discipline, race.location));
        }
      }
    }
  }
  return out;
}
