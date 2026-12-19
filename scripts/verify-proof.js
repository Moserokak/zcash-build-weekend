#!/usr/bin/env node
// Offline check of a sealed-answer proof downloaded from Campus Board ("⬇ Proof JSON").
//   npm run verify -- campus-board-seal-12.json
// Exit code 0 = the file is self-consistent; the last step (memo on chain) is checked in a wallet.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const file = process.argv[2];
if (!file) { console.error('Usage: npm run verify -- <proof.json>'); process.exit(2); }
let p;
try { p = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.error('Cannot read proof:', e.message); process.exit(2); }

let ok = true;
const check = (label, pass, detail = '') => { console.log(`${pass ? '✅' : '❌'} ${label}${detail ? ' ' + detail : ''}`); if (!pass) ok = false; };

check('format is campus-board-seal-proof-v1', p.format === 'campus-board-seal-proof-v1');
const post = p.post || {};
const rebuilt = JSON.stringify(['campus-board-seal-v1', post.id, post.createdAt, post.identity, post.username || '', post.body]);
check('canonical text is built from the post', rebuilt === p.canonical);
const hash = createHash('sha256').update(String(p.canonical), 'utf8').digest('hex');
check('sha256(canonical) equals the sealed fingerprint', hash === p.sha256, `(${hash.slice(0, 16)}…)`);
check('memo carries this post id and fingerprint', p.memo === `CampusBoard seal #${post.id} sha256:${p.sha256}`);
check('transaction id looks like a Zcash txid', /^[0-9a-f]{64}$/.test(p.zcash?.txid || ''));

console.log('\nLast step (on chain): open this transaction in a Zcash wallet that holds the viewing key of');
console.log(`  ${p.zcash?.receivingAddress}`);
console.log(`  txid ${p.zcash?.txid}  (${p.zcash?.explorer})`);
console.log(`and check that its memo is exactly:\n  ${p.memo}`);
process.exit(ok ? 0 : 1);
