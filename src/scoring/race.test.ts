import { describe, expect, it } from 'vitest';

import { basePoints, scoreRace } from './race';
import { makeRace, makeResult } from './test-helpers';
import type { JuryBonus, Race, RaceResult } from './types';

function scoreOne(result: RaceResult, race: Race = makeRace(), others: RaceResult[] = [], jury: JuryBonus[] = []) {
  return scoreRace(race, [result, ...others], jury)[0];
}

const codesOf = (score: { breakdown: { code: string }[] }) => score.breakdown.map((i) => i.code);

describe('basePoints', () => {
  it('follows the World Cup scale', () => {
    expect(basePoints(1, false)).toBe(100);
    expect(basePoints(10, false)).toBe(26);
    expect(basePoints(30, false)).toBe(1);
    expect(basePoints(31, false)).toBe(0);
    expect(basePoints(null, false)).toBe(0);
  });

  it('gives points only to the top 15 at the finals', () => {
    expect(basePoints(15, true)).toBe(16);
    expect(basePoints(16, true)).toBe(0);
  });
});

describe('scoreRace', () => {
  it('gives tied athletes the points of the shared rank', () => {
    const scores = scoreRace(makeRace(), [
      makeResult('a', { rank: 3, gapToWinnerMs: 500 }),
      makeResult('b', { rank: 3, gapToWinnerMs: 500 }),
    ]);
    expect(scores.map((s) => s.total)).toEqual([60, 60]);
  });

  it('gives no points for cancelled or not yet completed races', () => {
    const result = makeResult('a', { rank: 1 });
    expect(scoreRace(makeRace({ status: 'cancelled' }), [result])).toEqual([]);
    expect(scoreRace(makeRace({ status: 'scheduled' }), [result])).toEqual([]);
  });

  describe('surprise bonuses', () => {
    it('SURPRISE_WIN for a win with bib 31 or higher', () => {
      const s = scoreOne(makeResult('a', { rank: 1, bib: 31 }));
      expect(codesOf(s)).toContain('SURPRISE_WIN');
      expect(codesOf(s)).not.toContain('SURPRISE_PODIUM');
    });

    it('SURPRISE_PODIUM for 2nd or 3rd with bib 31 or higher', () => {
      expect(codesOf(scoreOne(makeResult('a', { rank: 3, bib: 45 })))).toContain('SURPRISE_PODIUM');
      expect(codesOf(scoreOne(makeResult('a', { rank: 4, bib: 45 })))).not.toContain('SURPRISE_PODIUM');
      expect(codesOf(scoreOne(makeResult('a', { rank: 2, bib: 30 })))).not.toContain('SURPRISE_PODIUM');
    });
  });

  describe('DOMINATOR', () => {
    const winner = makeResult('a', { rank: 1, gapToWinnerMs: 0 });

    it('applies with a lead of more than 1.00 s', () => {
      const s = scoreOne(winner, makeRace(), [makeResult('b', { rank: 2, gapToWinnerMs: 1010 })]);
      expect(codesOf(s)).toContain('DOMINATOR');
    });

    it('does not apply with a lead of exactly 1.00 s', () => {
      const s = scoreOne(winner, makeRace(), [makeResult('b', { rank: 2, gapToWinnerMs: 1000 })]);
      expect(codesOf(s)).not.toContain('DOMINATOR');
    });

    it('does not apply to a shared win', () => {
      const s = scoreOne(winner, makeRace(), [
        makeResult('b', { rank: 1, gapToWinnerMs: 0 }),
        makeResult('c', { rank: 3, gapToWinnerMs: 1500 }),
      ]);
      expect(codesOf(s)).not.toContain('DOMINATOR');
    });
  });

  it('PHOTO_FINISH for 2nd within 0.05 s', () => {
    expect(codesOf(scoreOne(makeResult('a', { rank: 2, gapToWinnerMs: 50 })))).toContain('PHOTO_FINISH');
    expect(codesOf(scoreOne(makeResult('a', { rank: 2, gapToWinnerMs: 60 })))).not.toContain('PHOTO_FINISH');
  });

  it('BEST_RUN2 only in slalom and giant slalom', () => {
    const result = makeResult('a', { rank: 5, run1Rank: 9, run2Rank: 1 });
    expect(codesOf(scoreOne(result, makeRace({ discipline: 'SL' })))).toContain('BEST_RUN2');
    expect(codesOf(scoreOne(result, makeRace({ discipline: 'SG' })))).not.toContain('BEST_RUN2');
  });

  it('COMEBACK when gaining at least 10 positions in the second run', () => {
    const gs = makeRace({ discipline: 'GS' });
    expect(codesOf(scoreOne(makeResult('a', { rank: 20, run1Rank: 30 }), gs))).toContain('COMEBACK');
    expect(codesOf(scoreOne(makeResult('a', { rank: 21, run1Rank: 30 }), gs))).not.toContain('COMEBACK');
  });

  it('HOME_HERO for an Italian on the podium in Italy', () => {
    const italy = makeRace({ country: 'ITA' });
    expect(codesOf(scoreOne(makeResult('a', { rank: 3, nation: 'ITA' }), italy))).toContain('HOME_HERO');
    expect(codesOf(scoreOne(makeResult('a', { rank: 4, nation: 'ITA' }), italy))).not.toContain('HOME_HERO');
    expect(codesOf(scoreOne(makeResult('a', { rank: 1, nation: 'SUI' }), italy))).not.toContain('HOME_HERO');
    expect(codesOf(scoreOne(makeResult('a', { rank: 1, nation: 'ITA' })))).not.toContain('HOME_HERO');
  });

  it('FIRST_POINTS only when the athlete actually scores', () => {
    expect(codesOf(scoreOne(makeResult('a', { rank: 28, careerFirstPoints: true })))).toContain('FIRST_POINTS');
    const finals = makeRace({ isFinals: true });
    expect(codesOf(scoreOne(makeResult('a', { rank: 20, careerFirstPoints: true }), finals))).not.toContain(
      'FIRST_POINTS',
    );
  });

  describe('maluses', () => {
    it('DSQ −15, DNF −10, DNQ_RUN2 −5', () => {
      expect(scoreOne(makeResult('a', { status: 'DSQ' })).total).toBe(-15);
      expect(scoreOne(makeResult('a', { status: 'DNF' })).total).toBe(-10);
      expect(scoreOne(makeResult('a', { status: 'DNQ_RUN2' })).total).toBe(-5);
    });

    it('no malus for DNF due to injury or DNS', () => {
      expect(scoreOne(makeResult('a', { status: 'DNF', injuryDnf: true })).total).toBe(0);
      expect(scoreOne(makeResult('a', { status: 'DNS' })).total).toBe(0);
    });
  });

  describe('jury bonuses', () => {
    it('are added for finishers, up to 15 points per race', () => {
      const s = scoreOne(makeResult('a', { rank: 30 }), makeRace(), [], [
        { athleteId: 'a', code: 'SAMBA', points: 10 },
        { athleteId: 'a', code: 'SKIS_UP', points: 5 },
        { athleteId: 'a', code: 'FAN_GIFT', points: 5 },
      ]);
      expect(s.bonus).toBe(15);
      expect(s.total).toBe(16);
    });

    it('use the points stored with the bonus, including admin-defined ones', () => {
      const s = scoreOne(makeResult('a', { rank: 30 }), makeRace(), [], [
        { athleteId: 'a', code: 'NEW_CELEBRATION', points: 7 },
      ]);
      expect(s.breakdown).toContainEqual({ code: 'NEW_CELEBRATION', points: 7 });
      expect(s.total).toBe(8);
    });

    it('are ignored for athletes who do not finish', () => {
      const s = scoreOne(makeResult('a', { status: 'DNF' }), makeRace(), [], [
        { athleteId: 'a', code: 'SNOW_ANGEL', points: 5 },
      ]);
      expect(s.total).toBe(-10);
    });

    it('only apply to the athlete they were given to', () => {
      const s = scoreOne(makeResult('a', { rank: 30 }), makeRace(), [], [
        { athleteId: 'b', code: 'SHOEY', points: 15 },
      ]);
      expect(s.total).toBe(1);
    });
  });
});
