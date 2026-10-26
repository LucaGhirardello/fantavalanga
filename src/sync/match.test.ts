import { describe, expect, it } from 'vitest';

import { matchAthlete, nameKeys, titleCase, type KnownAthlete } from './match';

const athlete = (id: number, first_name: string, last_name: string, nation: string, fis_code: string | null = null): KnownAthlete => ({
  id,
  first_name,
  last_name,
  nation,
  fis_code,
});

const ours = [
  athlete(1, 'Cornelia', 'Öhlund', 'SWE'),
  athlete(2, 'Loïc', 'Meillard', 'SUI'),
  athlete(3, 'Lucas Pinheiro', 'Braathen', 'BRA'),
  athlete(4, 'Atle', 'Lie McGrath', 'NOR'),
  athlete(5, 'Kira', 'Weidle-Winkelmann', 'GER'),
  athlete(6, 'Nina', "O'Brien", 'USA'),
  athlete(7, 'Paula', 'Moltzan', 'USA', '539909'),
  athlete(8, 'Zrinka', 'Ljutić', 'CRO'),
];

const fis = (lastName: string, firstName: string, nation: string, fisCode = '0') => ({ lastName, firstName, nation, fisCode });

describe('nameKeys', () => {
  it('produces both spellings of umlauts', () => {
    expect(nameKeys('Cornelia', 'Öhlund')).toEqual(['cornelia ohlund', 'cornelia oehlund']);
  });
});

describe('matchAthlete', () => {
  it('matches by FIS code first', () => {
    expect(matchAthlete(fis('ANYTHING', 'X', 'USA', '539909'), ours)?.id).toBe(7);
  });

  it('matches FIS spellings of our names', () => {
    expect(matchAthlete(fis('OEHLUND', 'Cornelia', 'SWE'), ours)?.id).toBe(1);
    expect(matchAthlete(fis('MEILLARD', 'Loic', 'SUI'), ours)?.id).toBe(2);
    expect(matchAthlete(fis('PINHEIRO BRAATHEN', 'Lucas', 'BRA'), ours)?.id).toBe(3);
    expect(matchAthlete(fis('MCGRATH', 'Atle Lie', 'NOR'), ours)?.id).toBe(4);
    expect(matchAthlete(fis('WEIDLE-WINKELMANN', 'Kira', 'GER'), ours)?.id).toBe(5);
    expect(matchAthlete(fis('O BRIEN', 'Nina', 'USA'), ours)?.id ?? matchAthlete(fis('OBRIEN', 'Nina', 'USA'), ours)?.id).toBe(6);
    expect(matchAthlete(fis('LJUTIC', 'Zrinka', 'CRO'), ours)?.id).toBe(8);
    expect(matchAthlete(fis('HURT', 'A J', 'USA'), [athlete(9, 'AJ', 'Hurt', 'USA')])?.id).toBe(9);
    // As FIS actually writes it: all capitals, so everything ends up in the surname.
    expect(matchAthlete(fis('HURT A J', '', 'USA'), [athlete(9, 'AJ', 'Hurt', 'USA')])?.id).toBe(9);
  });

  it('does not match a different nation or an unknown athlete', () => {
    expect(matchAthlete(fis('MEILLARD', 'Loic', 'FRA'), ours)).toBeNull();
    expect(matchAthlete(fis('NEWCOMER', 'Anna', 'ITA'), ours)).toBeNull();
  });

  it('does not reuse an athlete already linked to another FIS code', () => {
    expect(matchAthlete(fis('MOLTZAN', 'Paula', 'USA', '999'), ours)).toBeNull();
  });
});

describe('titleCase', () => {
  it('formats FIS capitals for new athletes', () => {
    expect(titleCase('PINHEIRO BRAATHEN')).toBe('Pinheiro Braathen');
    expect(titleCase('WEIDLE-WINKELMANN')).toBe('Weidle-Winkelmann');
  });
});
