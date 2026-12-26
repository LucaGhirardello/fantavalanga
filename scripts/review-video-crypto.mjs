// One-time encryption for the App Review screen recording (26/12/2026).
// The repository is public, so the recording reaches the GitHub runner only encrypted: the
// runner makes a one-time X25519 key pair and publishes the public half, the sender encrypts
// the file to it (X25519 + HKDF-SHA256 + AES-256-GCM) and pushes it. The private half exists
// only in the runner's memory, so nobody can decrypt the file once that run has ended.
import { Buffer } from 'node:buffer';
import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  hkdfSync,
  randomBytes,
} from 'node:crypto';

const MAGIC = Buffer.from('FVV1');
const INFO = Buffer.from('fantavalanga review video v1');

const rawPublic = (key) => Buffer.from(key.export({ format: 'jwk' }).x, 'base64url');
const importPublic = (raw) =>
  createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: Buffer.from(raw).toString('base64url') }, format: 'jwk' });

function aesKey(privateKey, peerRaw, ephemeralRaw, recipientRaw) {
  const shared = diffieHellman({ privateKey, publicKey: importPublic(peerRaw) });
  return Buffer.from(hkdfSync('sha256', shared, Buffer.concat([ephemeralRaw, recipientRaw]), INFO, 32));
}

/** A new one-time key pair; `publicKey` is the base64url text to publish. */
export function newRecipient() {
  const { publicKey, privateKey } = generateKeyPairSync('x25519');
  return { publicKey: rawPublic(publicKey).toString('base64url'), privateKey };
}

/** Encrypts `plain` to a recipient's published key. */
export function encryptFor(recipientPublic, plain) {
  const recipientRaw = Buffer.from(recipientPublic, 'base64url');
  if (recipientRaw.length !== 32) throw new Error('Not an X25519 public key');
  const ephemeral = generateKeyPairSync('x25519');
  const ephemeralRaw = rawPublic(ephemeral.publicKey);
  const key = aesKey(ephemeral.privateKey, recipientRaw, ephemeralRaw, recipientRaw);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, ephemeralRaw, iv, cipher.getAuthTag(), body]);
}

/** Decrypts what encryptFor made for this recipient; throws if the data was altered. */
export function decryptWith(recipient, blob) {
  if (!blob.subarray(0, 4).equals(MAGIC)) throw new Error('Not an encrypted recording');
  const ephemeralRaw = blob.subarray(4, 36);
  const iv = blob.subarray(36, 48);
  const tag = blob.subarray(48, 64);
  const key = aesKey(recipient.privateKey, ephemeralRaw, ephemeralRaw, Buffer.from(recipient.publicKey, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(blob.subarray(64)), decipher.final()]);
}
