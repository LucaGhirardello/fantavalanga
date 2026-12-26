import { describe, expect, it } from 'vitest';

import { instagramAccountId, instagramCaption, kitsToPost, previewRound } from './publish';

const lock8 = '2026-12-28T08:00:00Z'; // 09:00 in Italy
const locks = new Map<number, string | null>([[8, lock8]]);
const preview = { id: '2026-12-28-anteprima-giornata-8', madeAt: new Date('2026-12-26T14:00:00Z'), published: false };

describe('kitsToPost', () => {
  it('posts a preview the evening before the lock, once, and never after the lock', () => {
    expect(kitsToPost(new Date('2026-12-26T13:00:00Z'), [preview], locks)).toEqual([]);
    expect(kitsToPost(new Date('2026-12-26T20:53:00Z'), [preview], locks)).toEqual([preview.id]);
    expect(kitsToPost(new Date('2026-12-26T20:53:00Z'), [{ ...preview, published: true }], locks)).toEqual([]);
    expect(kitsToPost(new Date('2026-12-28T08:00:00Z'), [preview], locks)).toEqual([]);
  });

  it('posts results while fresh, and skips old or unknown folders', () => {
    const res = { id: '2026-12-29-risultati', madeAt: new Date('2026-12-29T13:53:00Z'), published: false };
    expect(kitsToPost(new Date('2026-12-29T13:55:00Z'), [res], locks)).toEqual([res.id]);
    expect(kitsToPost(new Date('2026-12-31T13:55:00Z'), [res], locks)).toEqual([]);
    expect(kitsToPost(new Date('2026-12-29T13:55:00Z'), [{ ...res, id: 'bozza' }], locks)).toEqual([]);
    // A results kit of an old race day stays unposted even if its folder looks new.
    expect(kitsToPost(new Date('2026-12-29T13:55:00Z'), [{ ...res, id: '2026-12-23-risultati' }], locks)).toEqual([]);
  });

  it('needs the lock of the round', () => {
    expect(kitsToPost(new Date('2026-12-26T20:53:00Z'), [preview], new Map())).toEqual([]);
    expect(previewRound(preview.id)).toBe(8);
    expect(previewRound('2026-12-23-risultati')).toBeNull();
  });
});

describe('instagramCaption', () => {
  it('takes the Instagram block of testi.md', () => {
    const md = '# Anteprima\n\nTesto.\n\n## Instagram\n\n```\nGiornata 8 ⛷️\n\n#FantaValanga #sci\n```\n\n## Facebook\n\n```\nAltro\n```\n';
    expect(instagramCaption(md)).toBe('Giornata 8 ⛷️\n\n#FantaValanga #sci');
  });

  it('refuses a missing or too long caption', () => {
    expect(instagramCaption('# Solo titolo')).toBeNull();
    expect(instagramCaption(`## Instagram\n\n\`\`\`\n${'a'.repeat(2201)}\n\`\`\`\n`)).toBeNull();
  });
});

describe('instagramAccountId', () => {
  it('picks only the wanted account', () => {
    const data = [{ id: '1', username: 'altro' }, { id: '2', username: 'fantavalanga' }];
    expect(instagramAccountId(data, 'fantavalanga')).toBe('2');
    expect(instagramAccountId([data[0]], 'fantavalanga')).toBeNull();
    expect(instagramAccountId(undefined, 'fantavalanga')).toBeNull();
  });
});
