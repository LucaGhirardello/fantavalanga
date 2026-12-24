import { describe, expect, it } from 'vitest';

import { dueKits, previewId, resultsId, romeDay, type KitRace, type KitRound } from './plan';
import { dateRange, lockText, placeTags, previewTexts, raceName, resultsTexts, shortDay, winnerShareText } from './texts';

const round11: KitRound = { id: 11, number: 11, start_date: '2027-01-15', end_date: '2027-01-17', lock_at: '2027-01-15T09:00:00Z' };
const race = (id: number, date: string, over: Partial<KitRace> = {}): KitRace => ({
  id, round_id: 11, race_date: date, start_time: `${date}T10:30:00Z`, location: "Cortina d'Ampezzo",
  discipline: 'DH', gender: 'F', status: 'scheduled', is_world_champs: false, is_finals: false, ...over,
});

describe('dueKits', () => {
  const races = [race(1, '2027-01-15'), race(2, '2027-01-16'), race(3, '2027-01-17', { discipline: 'SG' })];

  it('makes the preview within 42 hours of the lock, once', () => {
    const now = new Date('2027-01-14T18:00:00Z');
    const kits = dueKits(now, [round11], races, new Set());
    expect(kits.map((k) => k.id)).toEqual([previewId(round11)]);
    expect(dueKits(now, [round11], races, new Set([previewId(round11)]))).toEqual([]);
  });

  it('makes no preview too early or after the lock', () => {
    expect(dueKits(new Date('2027-01-13T12:00:00Z'), [round11], races, new Set())).toEqual([]);
    expect(dueKits(new Date('2027-01-15T09:30:00Z'), [round11], races, new Set()).filter((k) => k.kind === 'anteprima')).toEqual([]);
  });

  it('makes results only when every race of the day is completed', () => {
    const now = new Date('2027-01-16T20:00:00Z');
    const done = [race(1, '2027-01-15', { status: 'completed' }), race(2, '2027-01-16', { status: 'completed' }), races[2]];
    const kits = dueKits(now, [round11], done, new Set([resultsId('2027-01-15')]));
    expect(kits).toHaveLength(1);
    expect(kits[0]).toMatchObject({ kind: 'risultati', date: '2027-01-16', roundOver: false });
    const twoSameDay = [...done, race(4, '2027-01-16', { gender: 'M' })];
    expect(dueKits(now, [round11], twoSameDay, new Set([resultsId('2027-01-15')]))).toEqual([]);
  });

  it('marks the last day of the round and ignores cancelled races', () => {
    const now = new Date('2027-01-17T19:00:00Z');
    const all = [race(1, '2027-01-15', { status: 'completed' }), race(2, '2027-01-16', { status: 'cancelled' }), race(3, '2027-01-17', { status: 'completed' })];
    const kits = dueKits(now, [round11], all, new Set([resultsId('2027-01-15')]));
    expect(kits.map((k) => k.id)).toEqual([resultsId('2027-01-17')]);
    expect(kits[0]).toMatchObject({ roundOver: true });
  });

  it('uses the Italian date', () => {
    expect(romeDay(new Date('2027-03-20T23:30:00Z'))).toBe('2027-03-21');
  });
});

describe('texts', () => {
  it('formats dates and names in Italian', () => {
    expect(raceName({ discipline: 'GS', gender: 'M' })).toBe('Gigante maschile');
    expect(shortDay('2027-01-15')).toBe('ven 15/01');
    expect(lockText('2027-01-15T09:00:00Z')).toBe('venerdì 15 gennaio, ore 10:00');
    expect(dateRange('2027-01-15', '2027-01-17')).toBe('15–17 gennaio');
    expect(dateRange('2027-01-29', '2027-02-01')).toBe('29 gennaio – 1 febbraio');
    expect(placeTags([{ location: "Cortina d'Ampezzo" }, { location: 'Kranjska Gora' }, { location: 'Åre' }])).toEqual(['#CortinadAmpezzo', '#KranjskaGora', '#Are']);
  });

  it('says who had the winner', () => {
    expect(winnerShareText(0)).toBe('Nessuno aveva il vincitore in squadra');
    expect(winnerShareText(0.25)).toBe('Il vincitore era nel 25% delle squadre');
    expect(winnerShareText(0.11)).toBe("Il vincitore era nell'11% delle squadre");
    expect(winnerShareText(0.8)).toBe("Il vincitore era nell'80% delle squadre");
  });

  it('writes the preview with lock time, races and link', () => {
    const t = previewTexts({
      round: round11, races: [race(1, '2027-01-15')], teams: 120,
      picks: [{ name: 'S. Goggia', nation: 'ITA', share: 0.62 }], bargains: [{ name: 'A. Rossi', nation: 'ITA', price: 6, points: 80 }],
    });
    expect(t.instagram).toContain('Formazione entro venerdì 15 gennaio, ore 10:00');
    expect(t.instagram).toContain("ven 15/01 · Cortina d'Ampezzo · Discesa femminile");
    expect(t.instagram).toContain('S. Goggia (62%)');
    expect(t.facebook).toContain('https://fantavalanga.com/scopri');
    expect(t.whatsapp).toContain('*venerdì 15 gennaio, ore 10:00*');
  });

  it('writes the results with podium, top scorer and round stats', () => {
    const t = resultsTexts({
      date: '2027-01-17', round: round11, roundStats: { teams: 150, best: 412, average: 180 },
      races: [{ race: race(3, '2027-01-17', { discipline: 'SG', status: 'completed' }), podium: [{ name: 'A. Uno', nation: 'ITA' }, { name: 'B. Due', nation: 'SUI' }, { name: 'C. Tre', nation: 'AUT' }], topScorers: [{ name: 'A. Uno', nation: 'ITA', points: 130 }], winnerShare: 0.25 }],
    });
    expect(t.instagram).toContain('1. A. Uno (ITA)  2. B. Due (SUI)  3. C. Tre (AUT)');
    expect(t.instagram).toContain('Il vincitore era nel 25% delle squadre.');
    expect(t.instagram).toContain('Giornata 11 chiusa: 150 squadre in gara, record di giornata 412 punti, media 180.');
    expect(t.whatsapp).toContain('*SuperG femminile*: vince A. Uno, top fanta A. Uno (130)');
  });
});
