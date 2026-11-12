import { describe, expect, it } from 'vitest';

import { ageOn, bioFacts, medalsLabel, seasonLabel } from './bio';

const labels = {
  age: 'Età', born: 'Nata il', nation: 'Nazione', height: 'Altezza', skis: 'Sci', debut: 'In Coppa dal',
  wins: 'Vittorie', podiums: 'Podi', best: 'Miglior risultato', globes: 'Coppe di cristallo', worlds: 'Mondiali', olympics: 'Olimpiadi',
};

describe('athlete card facts', () => {
  it('computes age and season labels', () => {
    expect(ageOn('1994-04-07', '2026-11-12')).toBe(32);
    expect(ageOn('1994-12-07', '2026-11-12')).toBe(31);
    expect(seasonLabel(2008)).toBe('2007/08');
    expect(medalsLabel([2, 0, 1])).toBe('🥇 2 · 🥉 1');
  });

  it('shows only the data we have', () => {
    const facts = bioFacts({ nation: 'USA', birth_date: '1994-04-07', skis: 'Van Deer', wc_wins: 1, wc_podiums: 11, wc_best_rank: 1 }, labels, '2026-11-12', (d) => d);
    expect(facts.map((f) => f.label)).toEqual(['Età', 'Nata il', 'Nazione', 'Sci', 'Vittorie', 'Podi', 'Miglior risultato']);
    expect(bioFacts({ nation: 'ITA' }, labels, '2026-11-12', (d) => d)).toEqual([{ label: 'Nazione', value: 'ITA' }]);
  });
});
