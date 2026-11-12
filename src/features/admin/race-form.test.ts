import { describe, expect, it } from 'vitest';

import { raceRowFromForm, raceStatus, type RaceForm } from './race-form';

const rounds = [
  { id: 19, start_date: '2027-03-08' },
  { id: 20, start_date: '2027-03-15' },
];
const form: RaceForm = {
  race_date: '12/3/2027',
  time: '10.30',
  time2: '',
  watch_channel: ' Rai 2 ',
  watch_url: 'https://www.raiplay.it/dirette/rai2',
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
        run2_time: null,
        watch_channel: 'Rai 2',
        watch_url: 'https://www.raiplay.it/dirette/rai2',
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
    expect(raceRowFromForm({ ...form, time2: 'dopo' }, rounds)).toEqual({ error: 'time2' });
    expect(raceRowFromForm({ ...form, time2: '13:30' }, rounds)).toMatchObject({ row: { run2_time: '2027-03-12T12:30:00.000Z' } });
    expect(raceRowFromForm({ ...form, watch_url: 'raiplay.it' }, rounds)).toEqual({ error: 'watch_url' });
    expect(raceRowFromForm({ ...form, watch_url: '', watch_channel: '' }, rounds)).toMatchObject({ row: { watch_url: null, watch_channel: null } });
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
