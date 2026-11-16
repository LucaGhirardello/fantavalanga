import { describe, expect, it } from 'vitest';

import { isQuiet, planPushes, type PushData, type PushUser } from './plan';

const at = (iso: string) => Date.parse(iso);
const user = (extra: Partial<PushUser> = {}): PushUser => ({
  userId: 'u1',
  prefs: { lock: true, results: true, start: false },
  teamName: 'Valanga Rosa',
  firstRound: 2,
  lineup: [4, 5, 6],
  captainId: 4,
  changes: {},
  sentToday: 0,
  sent: new Set(),
  ...extra,
});
const race = { id: 3, round_number: 2, race_date: '2026-11-14', start_time: '2026-11-14T09:00:00Z', location: 'Levi', discipline: 'SL', gender: 'F', status: 'scheduled' };
const base = (extra: Partial<PushData> = {}): PushData => ({
  now: at('2026-11-14T08:50:00Z'),
  rounds: [{ id: 2, number: 2, lock_at: '2026-11-14T08:00:00Z' }, { id: 3, number: 3, lock_at: '2026-11-21T08:30:00Z' }],
  races: [race],
  startList: [{ race_id: 3, athlete_id: 4, bib: 7 }, { race_id: 3, athlete_id: 5, bib: 22 }],
  results: [],
  athletes: new Map([[4, { first_name: 'Sofia', last_name: 'Goggia' }], [5, { first_name: 'Lara', last_name: 'Della Mea' }], [6, { first_name: 'Asja', last_name: 'Zenere' }]]),
  users: [user()],
  ...extra,
});

describe('lock reminder', () => {
  it('goes out in the import less than 90 minutes before the lock, even at night', () => {
    const msgs = planPushes(base({ now: at('2026-11-21T07:07:00Z') }));
    expect(msgs).toEqual([expect.objectContaining({ kind: 'lock', ref: 'round:3', title: '🔒 Giornata 3: si chiude alle 09:30' })]);
    expect(planPushes(base({ now: at('2026-11-21T06:50:00Z') }))).toEqual([]);
    expect(planPushes(base({ now: at('2026-11-21T07:07:00Z'), rounds: [{ id: 3, number: 3, lock_at: '2026-11-21T00:30:00Z' }] }))).toEqual([]);
    expect(planPushes(base({ now: at('2026-11-20T23:30:00Z'), rounds: [{ id: 3, number: 3, lock_at: '2026-11-21T00:30:00Z' }] }))[0]?.kind).toBe('lock');
  });
  it('never twice, and not if switched off', () => {
    expect(planPushes(base({ now: at('2026-11-21T07:07:00Z'), users: [user({ sent: new Set(['lock:round:3']) })] }))).toEqual([]);
    expect(planPushes(base({ now: at('2026-11-21T07:07:00Z'), users: [user({ prefs: { lock: false, results: true, start: true } })] }))).toEqual([]);
  });
});

describe('evening before the lock: you still have your change', () => {
  // Round 3 locks on Saturday 21/11 at 9:30 Italian time (8:30 UTC).
  const eve = (now: string, extra: Partial<PushUser> = {}, races: PushData['races'] = []) =>
    planPushes(base({ now: at(now), races, users: [user(extra)] }));
  it('from 19:00 Italian time of the evening before, if the change is still unused', () => {
    expect(eve('2026-11-20T08:40:00Z')).toEqual([]);
    expect(eve('2026-11-20T17:50:00Z')).toEqual([]);
    const [m] = eve('2026-11-20T18:07:00Z');
    expect(m).toMatchObject({ kind: 'lock', ref: 'eve:3', url: '/?cambia=1' });
    expect(m.title).toContain('Giornata 3');
    expect(m.body).toContain('sab alle 09:30');
  });
  it('not if the change was already used, nor at night, nor twice, nor if switched off', () => {
    expect(eve('2026-11-20T18:07:00Z', { changes: { 3: 1 } })).toEqual([]);
    expect(eve('2026-11-20T22:30:00Z')).toEqual([]);
    expect(eve('2026-11-20T18:07:00Z', { sent: new Set(['lock:eve:3']) })).toEqual([]);
    expect(eve('2026-11-20T18:07:00Z', { prefs: { lock: false, results: true, start: false } })).toEqual([]);
  });
  it('missed the evening: the morning of the lock day (lock at 10:30 here)', () => {
    const late = planPushes(base({ now: at('2026-11-21T07:10:00Z'), races: [], rounds: [{ id: 3, number: 3, lock_at: '2026-11-21T09:30:00Z' }] }));
    expect(late.map((m) => m.ref)).toEqual(['eve:3']);
  });
  it('not while the previous round is still racing (the change is not possible yet)', () => {
    const sunday = { ...race, id: 9, round_number: 2, race_date: '2026-11-20' };
    expect(eve('2026-11-20T18:07:00Z', {}, [sunday])).toEqual([]);
  });
  it("before the team's first round: unlimited changes", () => {
    const [m] = eve('2026-11-20T18:07:00Z', { firstRound: 3 });
    expect(m.body).toContain('illimitati');
  });
  it('in the last 90 minutes the lock reminder goes out instead', () => {
    expect(eve('2026-11-21T07:10:00Z').map((m) => m.ref)).toEqual(['round:3']);
  });
});

describe('about to start', () => {
  const on = { lock: false, results: true, start: true };
  it('about 5 minutes before the estimated start, only if switched on', () => {
    // Bib 7: about 10:06 Italian time; at 10:00 it is 6 minutes away.
    const msgs = planPushes(base({ now: at('2026-11-14T09:00:00Z'), users: [user({ prefs: on })] }));
    expect(msgs).toEqual([expect.objectContaining({ kind: 'start', title: 'Tra circa 6 minuti scende Sofia Goggia', body: 'Pettorale 7 · Slalom di Levi' })]);
    expect(planPushes(base({ now: at('2026-11-14T09:00:00Z') }))).toEqual([]);
  });
  it('does not count in the daily limit', () => {
    expect(planPushes(base({ now: at('2026-11-14T09:00:00Z'), users: [user({ prefs: on, sentToday: 2 })] }))).toHaveLength(1);
  });
});

describe('results', () => {
  const done = base({
    now: at('2026-11-14T13:40:00Z'),
    races: [{ ...race, status: 'completed' }],
    results: [
      { race_id: 3, athlete_id: 4, rank: 1, status: 'OK', total: 100 },
      { race_id: 3, athlete_id: 5, rank: 3, status: 'OK', total: 60 },
      { race_id: 3, athlete_id: 6, rank: null, status: 'DNF', total: -10 },
    ],
  });
  it('when the day is over: total with the captain doubled, and the winner', () => {
    expect(planPushes(done)).toEqual([
      expect.objectContaining({ kind: 'results', ref: 'day:2026-11-14', title: 'Valanga Rosa: 250 punti oggi', body: 'Sofia Goggia vince! +200. Guarda la tua giornata.', url: '/story' }),
    ]);
  });
  it('not while a race of the day is still on, not at night, not past the limit', () => {
    expect(planPushes({ ...done, races: [{ ...race, status: 'completed' }, { ...race, id: 9, status: 'scheduled' }] })).toEqual([]);
    expect(planPushes({ ...done, now: at('2026-11-14T22:30:00Z') })).toEqual([]);
    expect(planPushes({ ...done, users: [user({ sentToday: 2 })] })).toEqual([]);
  });
  it('the next morning it still tells about yesterday', () => {
    expect(planPushes({ ...done, now: at('2026-11-15T07:07:00Z') })[0]?.ref).toBe('day:2026-11-14');
  });
  it('only teams already playing', () => {
    expect(planPushes({ ...done, users: [user({ firstRound: 3 })] })).toEqual([]);
  });
});

describe('isQuiet', () => {
  it('23 to 8, Italian time', () => {
    expect(isQuiet(at('2026-11-14T22:00:00Z'))).toBe(true);
    expect(isQuiet(at('2026-11-14T06:59:00Z'))).toBe(true);
    expect(isQuiet(at('2026-11-14T07:00:00Z'))).toBe(false);
  });
});
