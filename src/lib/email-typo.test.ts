import { describe, expect, it } from 'vitest';

import { oneTypoApart, suggestEmail } from './email-typo';

describe('suggestEmail', () => {
  it.each([
    ['anna@gmail.coml', 'anna@gmail.com'],
    ['anna@gmail.con', 'anna@gmail.com'],
    ['anna@gmail.cm', 'anna@gmail.com'],
    ['anna@gmial.com', 'anna@gmail.com'],
    ['anna@gamil.com', 'anna@gmail.com'],
    ['anna@gmai.com', 'anna@gmail.com'],
    ['anna@gmail.it', 'anna@gmail.com'],
    ['anna.b+sci@hotmial.it', 'anna.b+sci@hotmail.it'],
    ['anna@libero.ti', 'anna@libero.it'],
    ['anna@iclod.com', 'anna@icloud.com'],
    ['anna@sciclub.con', 'anna@sciclub.com'],
  ])('%s → %s', (typed, meant) => expect(suggestEmail(typed)).toBe(meant));

  // Real services one letter away from another one, and domains we do not know.
  it.each([
    'anna@gmail.com', 'anna@mail.com', 'anna@ymail.com', 'anna@email.it', 'anna@gmx.at', 'anna@gmx.ch', 'anna@tim.it', 'anna@tin.it',
    'anna@live.it', 'anna@me.com', 'anna@web.de', 'anna@sciclub.it', 'anna@example.co', 'anna@provinz.bz.it', 'anna',
  ])('%s is left alone', (typed) => expect(suggestEmail(typed)).toBeNull());
});

describe('oneTypoApart', () => {
  it('counts one change only', () => {
    expect(oneTypoApart('gmail.com', 'gmail.com')).toBe(false);
    expect(oneTypoApart('gmal.co', 'gmail.com')).toBe(false);
    expect(oneTypoApart('gmaill.com', 'gmail.com')).toBe(true);
  });
});
