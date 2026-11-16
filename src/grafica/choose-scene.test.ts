import { describe, expect, it } from 'vitest';

import { chooseScene } from './choose-scene';

const race = (race_date: string, sfondo: string, gender = 'F', start = '10:00', status = 'scheduled') => ({
  race_date,
  start_time: `${race_date}T${start}:00+01:00`,
  status,
  sfondo,
  gender,
});
const at = (iso: string) => Date.parse(iso);

describe('chooseScene', () => {
  const levi = [race('2026-11-14', 'levi', 'F'), race('2026-11-15', 'levi', 'M')];
  it('the venue for the whole race week, "normale" in a week without races', () => {
    expect(chooseScene(levi, at('2026-11-09T08:00:00+01:00'))).toBe('levi');
    expect(chooseScene(levi, at('2026-11-13T20:00:00+01:00'))).toBe('levi');
    expect(chooseScene(levi, at('2026-11-14T08:00:00+01:00'))).toBe('levi');
    expect(chooseScene(levi, at('2026-11-15T22:30:00+01:00'))).toBe('levi');
    expect(chooseScene([], at('2026-11-14T10:00:00+01:00'))).toBe('normale');
  });
  it('after the last race of the week, still its scene', () => {
    const early = [race('2026-12-01', 'courchevel', 'F')];
    expect(chooseScene(early, at('2026-12-04T12:00:00+01:00'))).toBe('courchevel');
  });
  it('two venues: today\'s race; in between, the next race of the team\'s athletes', () => {
    const week = [race('2026-12-11', 'beaver', 'F'), race('2026-12-13', 'valdisere', 'M'), race('2026-12-14', 'beaver', 'F')];
    expect(chooseScene(week, at('2026-12-11T12:00:00+01:00'))).toBe('beaver');
    expect(chooseScene(week, at('2026-12-12T12:00:00+01:00'))).toBe('valdisere');
    expect(chooseScene(week, at('2026-12-12T12:00:00+01:00'), ['F'])).toBe('beaver');
  });
  it('the night scene of Alta Badia once the slalom has started', () => {
    const badia = [race('2026-12-21', 'altabadia', 'M', '10:00'), race('2026-12-21', 'altabadiaN', 'M', '18:00')];
    expect(chooseScene(badia, at('2026-12-21T11:00:00+01:00'))).toBe('altabadia');
    expect(chooseScene(badia, at('2026-12-21T18:05:00+01:00'))).toBe('altabadiaN');
  });
  it('cancelled races do not count', () => {
    expect(chooseScene([race('2026-11-28', 'killington', 'F', '10:00', 'cancelled')], at('2026-11-28T12:00:00+01:00'))).toBe('normale');
  });
});
