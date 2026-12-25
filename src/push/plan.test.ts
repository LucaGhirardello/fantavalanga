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
    expect(msgs).toEqual([expect.objectContaining({ kind: 'lock', ref: 'round:3', title: '🔒 La tua squadra si chiude alle 09:30' })]);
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
    expect(m.title).toBe('🔁 Puoi cambiare un giocatore');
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

describe('the race is starting (off by default)', () => {
  const on = { lock: false, results: true, start: true };
  it('from 10 minutes before the start, only if switched on and with an athlete in the start list', () => {
    const msgs = planPushes(base({ now: at('2026-11-14T08:52:00Z'), users: [user({ prefs: on })] }));
    expect(msgs).toEqual([expect.objectContaining({ kind: 'start', ref: 'start:3:1', title: '⛷️ Sta iniziando la gara', body: 'Slalom femminile di Levi' })]);
    expect(planPushes(base({ now: at('2026-11-14T08:52:00Z') }))).toEqual([]);
    expect(planPushes(base({ now: at('2026-11-14T08:52:00Z'), startList: [], users: [user({ prefs: on })] }))).toEqual([]);
  });
  it('two runs: the first and the second run', () => {
    const twoRuns = { ...race, run2_time: '2026-11-14T12:00:00Z' };
    expect(planPushes(base({ now: at('2026-11-14T08:55:00Z'), races: [twoRuns], users: [user({ prefs: on })] }))[0]?.title).toBe('⛷️ Sta iniziando la prima manche');
    expect(planPushes(base({ now: at('2026-11-14T11:55:00Z'), races: [twoRuns], users: [user({ prefs: on })] }))).toEqual([
      expect.objectContaining({ ref: 'start:3:2', title: '⛷️ Sta iniziando la seconda manche' }),
    ]);
  });
});

describe('points after each race', () => {
  const done = base({
    now: at('2026-11-14T13:40:00Z'),
    races: [{ ...race, status: 'completed' }],
    results: [
      { race_id: 3, athlete_id: 4, rank: 1, status: 'OK', total: 100 },
      { race_id: 3, athlete_id: 5, rank: 3, status: 'OK', total: 60 },
      { race_id: 3, athlete_id: 6, rank: null, status: 'DNF', total: -10 },
    ],
  });
  it('the race total with the captain doubled, and the winner', () => {
    expect(planPushes(done)).toEqual([
      expect.objectContaining({
        kind: 'results',
        ref: 'race:3',
        title: 'Valanga Rosa: 250 punti nell’ultima gara',
        body: 'Slalom femminile di Levi · Sofia Goggia vince! +200. Guarda i tuoi punti.',
        url: '/points',
      }),
    ]);
  });
  it('one per race, even with two races the same day; none at night; no daily limit', () => {
    const two = {
      ...done,
      races: [{ ...race, status: 'completed' }, { ...race, id: 9, status: 'completed' }],
      results: [...done.results, { race_id: 9, athlete_id: 5, rank: 2, status: 'OK', total: 80 }],
    };
    expect(planPushes(two).map((m) => m.ref)).toEqual(['race:3', 'race:9']);
    expect(planPushes({ ...done, now: at('2026-11-14T22:30:00Z') })).toEqual([]);
    expect(planPushes({ ...done, users: [user({ sentToday: 5 })] })).toHaveLength(1);
  });
  it('only on the day of the race, never the morning after', () => {
    expect(planPushes({ ...done, now: at('2026-11-15T09:00:00Z') })).toEqual([]);
  });
  it('not twice, and only teams already playing with an athlete in the race', () => {
    expect(planPushes({ ...done, users: [user({ sent: new Set(['results:race:3']) })] })).toEqual([]);
    expect(planPushes({ ...done, users: [user({ firstRound: 3 })] })).toEqual([]);
    expect(planPushes({ ...done, users: [user({ lineup: [99] })] })).toEqual([]);
  });
});

describe('isQuiet', () => {
  it('23 to 8, Italian time', () => {
    expect(isQuiet(at('2026-11-14T22:00:00Z'))).toBe(true);
    expect(isQuiet(at('2026-11-14T06:59:00Z'))).toBe(true);
    expect(isQuiet(at('2026-11-14T07:00:00Z'))).toBe(false);
  });
});

describe('extra snowflakes from the admin (23/11/2026)', () => {
  const quietDay = (extra: Partial<PushData> = {}) => base({ now: at('2026-11-17T10:00:00Z'), races: [], startList: [], ...extra });
  it('tells the team once, whatever the switches, opening the team editor', () => {
    const notices = [{ id: 7, amount: 5, total: 105 }];
    expect(planPushes(quietDay({ users: [user({ notices, prefs: { lock: false, results: false, start: false } })] }))).toEqual([
      {
        userId: 'u1',
        kind: 'notice',
        ref: 'notice:7',
        title: '❄️ Hai ricevuto 5 fiocchi extra!',
        body: 'Ora per la tua squadra puoi spendere fino a 105 fiocchi: usali al prossimo cambio.',
        url: '/?cambia=1',
      },
    ]);
    expect(planPushes(quietDay({ users: [user({ notices, sent: new Set(['notice:notice:7']) })] }))).toEqual([]);
  });
  it('waits for the morning at night', () => {
    expect(planPushes(quietDay({ now: at('2026-11-17T23:00:00Z'), users: [user({ notices: [{ id: 7, amount: 1, total: 101 }] })] }))).toEqual([]);
  });
});

describe('reports and blocks for the admin (25/12/2026)', () => {
  const quietDay = (extra: Partial<PushData> = {}) => base({ now: at('2026-12-25T10:00:00Z'), races: [], startList: [], ...extra });
  it('tells the admin once per new report, whatever the switches, opening the reports', () => {
    const off = { lock: false, results: false, start: false };
    expect(planPushes(quietDay({ users: [user({ moderation: { latestId: 12, open: 1 }, prefs: off })] }))).toEqual([
      {
        userId: 'u1',
        kind: 'notice',
        ref: 'moderation:12',
        title: '🚩 1 segnalazione da controllare',
        body: 'Un giocatore ha segnalato o bloccato una squadra. Apri Admin → Segnalazioni.',
        url: '/admin/reports',
      },
    ]);
    expect(planPushes(quietDay({ users: [user({ moderation: { latestId: 12, open: 1 }, sent: new Set(['notice:moderation:12']) })] }))).toEqual([]);
    const next = planPushes(quietDay({ users: [user({ moderation: { latestId: 13, open: 2 }, sent: new Set(['notice:moderation:12']) })] }));
    expect(next.map((m) => [m.ref, m.title])).toEqual([['moderation:13', '🚩 2 segnalazioni da controllare']]);
  });
  it('says nothing to players and waits for the morning at night', () => {
    expect(planPushes(quietDay({ users: [user()] }))).toEqual([]);
    expect(planPushes(quietDay({ now: at('2026-12-25T23:30:00Z'), users: [user({ moderation: { latestId: 12, open: 1 } })] }))).toEqual([]);
  });
});
