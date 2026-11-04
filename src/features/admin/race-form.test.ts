import { describe, expect, it } from 'vitest';

import { raceRowFromForm, raceStatus, type RaceForm } from './race-form';

const rounds = [
  { id: 19, start_date: '2027-03-08' },
  { id: 20, start_date: '2027-03-15' },
];
const form: RaceForm = {
  race_date: '12/3/2027',
  time: '10.30',
  location: ' Kvitfjell ',
  country: 'nor',
  discipline: 'SG',
  gender: 'F',
  cancelled: false,
  is_world_champs: false,
  is_finals: false,
  results_official: false,
};

describe('raceRowFromForm', () => {
  it('builds the row in the round of the week, start in Italian time', () => {
    expect(raceRowFromForm(form, rounds)).toEqual({
      row: {
        round_id: 19,
        race_date: '2027-03-12',
        start_time: '2027-03-12T09:30:00.000Z',
        location: 'Kvitfjell',
        country: 'NOR',
        discipline: 'SG',
        gender: 'F',
        is_world_champs: false,
        is_finals: false,
        results_official: false,
      },
    });
  });
  it('accepts an unknown start time and moves the race to another week', () => {
    const result = raceRowFromForm({ ...form, race_date: '16/03/2027', time: '' }, rounds);
    expect(result).toMatchObject({ row: { round_id: 20, start_time: null } });
  });
  it('explains what is wrong', () => {
    expect(raceRowFromForm({ ...form, race_date: '31/02/2027' }, rounds)).toEqual({ error: 'date' });
    expect(raceRowFromForm({ ...form, race_date: '2027-03-12' }, rounds)).toMatchObject({ row: { race_date: '2027-03-12' } });
    expect(raceRowFromForm({ ...form, time: '25:00' }, rounds)).toEqual({ error: 'time' });
    expect(raceRowFromForm({ ...form, country: 'NO' }, rounds)).toEqual({ error: 'country' });
    expect(raceRowFromForm({ ...form, race_date: '20/04/2027' }, rounds)).toEqual({ error: 'no_round' });
  });
});

describe('raceStatus', () => {
  it('follows the results unless cancelled', () => {
    expect(raceStatus(true, true)).toBe('cancelled');
    expect(raceStatus(false, true)).toBe('completed');
    expect(raceStatus(false, false)).toBe('scheduled');
  });
});
