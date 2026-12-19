// Protected pseudonyms: the first post under a pseudonym can bind it to an Ed25519 key made in the author's
// browser. After that, only posts signed with that key may use the pseudonym. The server stores the public key
// and nothing else about the author; each pseudonym gets its own key, so keys do not link pseudonyms together.
import { createHash, createPublicKey, verify } from 'node:crypto';

export const PSEUDO_SIG_VERSION = 'campus-board-pseudonym-v1';
const MAX_SKEW_MS = 10 * 60_000;
const B64URL = /^[A-Za-z0-9_-]+$/;

const sha256hex = (s) => createHash('sha256').update(s).digest('hex');

/** The exact bytes the browser signs: the raw strings it sent, so server-side cleaning cannot break the check. */
export function pseudonymMessage({ pseudonym, body, ts, parentId = null, board = null }) {
  return JSON.stringify([PSEUDO_SIG_VERSION, pseudonym, ts, sha256hex(body), parentId, board]);
}

/** Short public fingerprint of a key, shown next to the pseudonym. */
export function keyFingerprint(publicKey) {
  return sha256hex(Buffer.from(publicKey, 'base64url')).slice(0, 8);
}

/**
 * sig = { publicKey: base64url raw 32-byte Ed25519 key, signature: base64url, ts: ms }.
 * Returns { ok: true, publicKey, fingerprint } or { ok: false, error }.
 */
export function verifyPseudonymSig(sig, fields, now = Date.now()) {
  if (!sig || typeof sig !== 'object') return { ok: false, error: 'Invalid pseudonym signature' };
  const { publicKey, signature, ts } = sig;
  if (typeof publicKey !== 'string' || !B64URL.test(publicKey) || Buffer.from(publicKey, 'base64url').length !== 32
    || typeof signature !== 'string' || !B64URL.test(signature) || Buffer.from(signature, 'base64url').length !== 64
    || !Number.isSafeInteger(ts)) return { ok: false, error: 'Invalid pseudonym signature' };
  if (Math.abs(now - ts) > MAX_SKEW_MS) return { ok: false, error: 'Pseudonym signature expired, check your clock' };
  let ok = false;
  try {
    const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: publicKey }, format: 'jwk' });
    ok = verify(null, Buffer.from(pseudonymMessage({ ...fields, ts })), key, Buffer.from(signature, 'base64url'));
  } catch { ok = false; }
  if (!ok) return { ok: false, error: 'Invalid pseudonym signature' };
  return { ok: true, publicKey, fingerprint: keyFingerprint(publicKey) };
}
