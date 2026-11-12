/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  hasResults,
  parseBiography,
  parseCupHistory,
  parsePodiums,
  parseCalendar,
  parseCupPoints,
  parseEvent,
  parseRaceTable,
  parseTime,
  splitFisName,
} from './parse';

// Real FIS pages saved on 24/10/2026 (trimmed): Sölden opening weekend.
const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

describe('parseTime', () => {
  it('reads minutes and seconds', () => {
    expect(parseTime('1:07.86')).toBe(67_860);
    expect(parseTime('54.32')).toBe(54_320);
    expect(parseTime('')).toBeNull();
    expect(parseTime('+0.01')).toBeNull();
  });
});

describe('splitFisName', () => {
  it('splits capitalised surnames from first names', () => {
    expect(splitFisName('MOLTZAN Paula')).toEqual({ lastName: 'MOLTZAN', firstName: 'Paula' });
    expect(splitFisName('PINHEIRO BRAATHEN Lucas')).toEqual({ lastName: 'PINHEIRO BRAATHEN', firstName: 'Lucas' });
    expect(splitFisName('MCGRATH Atle Lie')).toEqual({ lastName: 'MCGRATH', firstName: 'Atle Lie' });
  });
});

describe('parseCalendar', () => {
  it('lists the World Cup events of the season', () => {
    const ids = parseCalendar(fixture('wc-calendar.html'));
    expect(ids[0]).toBe('62771');
    expect(ids.length).toBe(36);
  });
});

describe('parseEvent', () => {
  it('reads the Sölden races with start time, discipline, gender and status', () => {
    const races = parseEvent(fixture('soelden-event.html'));
    expect(races).toEqual([
      {
        raceId: '131577',
        date: '2026-10-24',
        start: '2026-10-24T10:30:00+02:00',
        run2Start: '2026-10-24T13:30:00+02:00',
        discipline: 'GS',
        gender: 'F',
        category: 'WC',
        cancelled: false,
        official: true,
      },
      {
        raceId: '131578',
        date: '2026-10-25',
        start: '2026-10-25T10:00:00+01:00',
        run2Start: '2026-10-25T13:00:00+01:00',
        discipline: 'GS',
        gender: 'M',
        category: 'WC',
        cancelled: false,
        official: false,
      },
    ]);
  });
});

describe('parseEvent with the venue name between columns (Val Gardena)', () => {
  it('skips training runs and finds category and gender', () => {
    const races = parseEvent(fixture('val-gardena-event.html'));
    expect(races.map((r) => [r.discipline, r.gender, r.category, r.date])).toEqual([
      ['SG', 'M', 'WC', '2026-12-18'],
      ['DH', 'M', 'WC', '2026-12-19'],
    ]);
  });
});

describe('parseRaceTable', () => {
  it('reads the women giant slalom results', () => {
    const entries = parseRaceTable(fixture('soelden-w-gs-results.html'));
    expect(hasResults(entries)).toBe(true);
    expect(entries[0]).toEqual({
      competitorId: '155859',
      fisCode: '539909',
      bib: 6,
      rank: 1,
      status: 'OK',
      lastName: 'MOLTZAN',
      firstName: 'Paula',
      nation: 'USA',
      birthYear: 1994,
      run1Ms: 67_860,
      run2Ms: 66_960,
      totalMs: 134_820,
    });
    expect(entries[1]).toMatchObject({ lastName: 'COLTURI', rank: 2, totalMs: 134_830 });
  });

  it('marks athletes below the result table with their status', () => {
    const entries = parseRaceTable(fixture('soelden-w-gs-results.html'));
    expect(entries.find((e) => e.lastName === 'OLIVIER')).toMatchObject({
      status: 'DNQ_RUN2',
      rank: null,
      run1Ms: 70_540,
      run2Ms: null,
    });
    expect(entries.find((e) => e.lastName === 'OEHLUND')).toMatchObject({ status: 'DNF', rank: null, run1Ms: null });
    const statuses = new Set(entries.map((e) => e.status));
    expect([...statuses].sort()).toEqual(['DNF', 'DNQ_RUN2', 'OK']);
  });

  it('reads a start list before the race', () => {
    const entries = parseRaceTable(fixture('soelden-m-gs-startlist.html'));
    expect(hasResults(entries)).toBe(false);
    expect(entries[0]).toMatchObject({
      fisCode: '422732',
      bib: 1,
      lastName: 'MCGRATH',
      firstName: 'Atle Lie',
      nation: 'NOR',
      status: 'OK',
      totalMs: null,
    });
    expect(entries.length).toBeGreaterThan(60);
  });
});

describe('parseCupPoints', () => {
  it('reads World Cup overall points per season', () => {
    const points = parseCupPoints(fixture('moltzan-cups.html'));
    expect(points.get(2026)).toBe(784);
    expect(points.get(2025)).toBe(549);
    expect(points.has(2018)).toBe(false);
  });

  it('ignores points of other cups', () => {
    const farEastCup =
      '<select><option value="FEC" selected="selected">Far East Cup</option></select>' +
      '<div>2026</div><div>Overall</div><div>1</div><div>763</div>';
    expect(parseCupPoints(farEastCup).size).toBe(0);
  });
});

describe('athlete biography (A2)', () => {
  it('reads birth date and skis', () => {
    expect(parseBiography(fixture('moltzan-bio.html'))).toEqual({ birthDate: '1994-04-07', skis: 'Van Deer' });
    expect(parseBiography(fixture('hirscher-bio.html'))).toEqual({ birthDate: '1989-03-02', skis: 'Van Deer' });
  });

  it('adds up World Cup, World Championships and Olympic podiums', () => {
    expect(parsePodiums(fixture('hirscher-podiums-wc.html'), 'WC')).toEqual({ first: 67, second: 47, third: 24 });
    expect(parsePodiums(fixture('hirscher-podiums-wsc.html'), 'WSC')).toEqual({ first: 5, second: 4, third: 0 });
    expect(parsePodiums(fixture('hirscher-podiums-owg.html'), 'OWG')).toEqual({ first: 2, second: 1, third: 0 });
    expect(parsePodiums(fixture('hirscher-podiums-wc.html'), 'OWG')).toBeNull();
  });

  it('does not count the leader of the season in progress as a globe', () => {
    expect(parseCupHistory(fixture('moltzan-cups.html'), 2027)).toEqual({ firstSeason: 2016, globes: 0 });
  });

  it('counts crystal globes and the first World Cup season', () => {
    const h = parseCupHistory(fixture('hirscher-cups.html'));
    expect(h.globes).toBeGreaterThanOrEqual(15);
    expect(h.firstSeason).toBeLessThanOrEqual(2008);
  });
});
