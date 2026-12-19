// Sealed answers: a signed-in author commits to the exact words of a post by sending a small
// shielded Zcash transaction whose encrypted memo carries the post's SHA-256 fingerprint.
//
// What Zcash guarantees: the transaction (and its memo) is in a mined block at a public height/time
// and cannot be changed afterwards. Anyone holding the receiving address's viewing key can read the memo.
// What this app enforces: only the post's author can attach a txid, once; the fingerprint is computed
// from the post as stored. What it does NOT do: read the chain itself. Verification of the memo is done
// in any Zcash wallet with the viewing key (see README, "Sealed answers").
import { createHash } from 'node:crypto';

export const SEAL_VERSION = 'campus-board-seal-v1';

/** The exact bytes that are fingerprinted. public/app.js builds the same string for the in-browser check. */
export function sealCanonical(row) {
  return JSON.stringify([SEAL_VERSION, row.id, row.created_at, row.identity_type, row.username || '', row.body]);
}

export function sealHash(row) {
  return createHash('sha256').update(sealCanonical(row), 'utf8').digest('hex');
}

/** Memo text (ASCII, ~95 bytes, well under the 512-byte memo limit). */
export function sealMemo(id, hash) {
  return `CampusBoard seal #${id} sha256:${hash}`;
}

/** A Zcash transaction id: 32 bytes, shown as 64 hex characters. */
export function cleanTxid(txid) {
  if (typeof txid !== 'string') return null;
  const t = txid.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(t) ? t : null;
}

export function explorerTxUrl(network, txid) {
  const host = network === 'testnet' ? 'https://testnet.zcashexplorer.app' : 'https://mainnet.zcashexplorer.app';
  return `${host}/transactions/${txid}`;
}
