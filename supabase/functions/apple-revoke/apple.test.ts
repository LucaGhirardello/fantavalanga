import { describe, expect, it } from 'vitest';

import { appleIdentity, clientSecret, idTokenSubject, p8Body } from './apple';

/** A throwaway P-256 key in the same PEM form as Apple's .p8 files. */
async function newKey() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const der = Buffer.from(await crypto.subtle.exportKey('pkcs8', pair.privateKey)).toString('base64');
  const pem = `-----BEGIN PRIVATE KEY-----\n${der.match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----\n`;
  return { pem, publicKey: pair.publicKey };
}

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString());
const jwt = (claims: object) => `${Buffer.from('{"alg":"RS256"}').toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;

describe('Apple client secret', () => {
  it('is an ES256 JWT for the app, signed with the key, valid 5 minutes', async () => {
    const { pem, publicKey } = await newKey();
    const secret = await clientSecret({
      teamId: 'TEAM123456',
      keyId: 'KEY1234567',
      privateKey: pem,
      clientId: 'com.fantavalanga.app',
      now: 1_800_000_000_000,
    });
    const [head, claims, signature] = secret.split('.');
    expect(decode(head)).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
    expect(decode(claims)).toEqual({
      iss: 'TEAM123456',
      iat: 1_800_000_000,
      exp: 1_800_000_300,
      aud: 'https://appleid.apple.com',
      sub: 'com.fantavalanga.app',
    });
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      Buffer.from(signature, 'base64url'),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });

  it('reads the key however it was pasted: whole file, one line, or with \\n written out', async () => {
    const { pem } = await newKey();
    expect(p8Body(pem.replace(/\n/g, ' '))).toEqual(p8Body(pem));
    expect(p8Body(pem.replace(/\n/g, '\\n'))).toEqual(p8Body(pem));
    expect(p8Body(pem.replace(/\n/g, '\r\n'))).toEqual(p8Body(pem));
  });
});

describe('idTokenSubject', () => {
  it('reads the Apple account of an id_token', () => {
    expect(idTokenSubject(jwt({ sub: '001234.abcdef.1234', aud: 'com.fantavalanga.app' }))).toBe('001234.abcdef.1234');
  });

  it('is null without a token or with a broken one', () => {
    expect(idTokenSubject(undefined)).toBeNull();
    expect(idTokenSubject('nonsense')).toBeNull();
    expect(idTokenSubject('a.%%%.c')).toBeNull();
  });
});

describe('appleIdentity', () => {
  it('finds the Apple account among the identities', () => {
    const user = {
      identities: [
        { provider: 'email', id: 'x' },
        { provider: 'apple', id: '001234.abcdef.1234', identity_data: { sub: '001234.abcdef.1234' } },
      ],
    };
    expect(appleIdentity(user)).toBe('001234.abcdef.1234');
  });

  it('falls back to the identity id, and is null without Apple', () => {
    expect(appleIdentity({ identities: [{ provider: 'apple', id: '001234.abcdef.1234', identity_data: null }] })).toBe('001234.abcdef.1234');
    expect(appleIdentity({ identities: [{ provider: 'google', id: '1' }] })).toBeNull();
    expect(appleIdentity(null)).toBeNull();
  });
});
