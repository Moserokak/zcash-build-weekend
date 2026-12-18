import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanBody, cleanPseudonym, cleanTipAddress, cleanPictureUrl, ZcashUtils as Z } from '../src/validate.js';
import { pkceChallenge } from '../src/oidc.js';
import { createRateLimiter } from '../src/ratelimit.js';
import { openDb } from '../src/db.js';

const data = Array.from({ length: 69 }, (_, i) => (i * 7 + 3) % 32);
const saplingMain = Z.bech32Encode('zs', data, 'bech32');
const unifiedMain = Z.bech32Encode('u', data.concat(data), 'bech32m');

test('PKCE S256 matches RFC 7636 test vector', () => {
  assert.equal(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('post body validation', () => {
  assert.equal(cleanBody('  hello \r\n world ').value, 'hello \n world');
  assert.equal(cleanBody('').ok, false);
  assert.equal(cleanBody('x'.repeat(1001)).ok, false);
  assert.equal(cleanBody('a‮b').ok, false, 'bidi override rejected');
  assert.equal(cleanBody('a\n\n\n\n\nb').ok, false);
  assert.equal(cleanBody(42).ok, false);
});

test('pseudonym validation blocks impersonation of verified badge', () => {
  assert.equal(cleanPseudonym('  night   owl ').value, 'night owl');
  for (const bad of ['a', 'x'.repeat(33), 'Admin', 'zcashme_team', '✓ Real', 'Verified Bob', '<b>hi</b>'])
    assert.equal(cleanPseudonym(bad).ok, false, bad);
});

test('tip address must be valid and shielded', async () => {
  assert.equal((await cleanTipAddress('')).value, null);
  assert.equal((await cleanTipAddress(saplingMain)).ok, true);
  assert.equal((await cleanTipAddress(unifiedMain)).ok, true);
  assert.equal((await cleanTipAddress('t1notreal')).ok, false);
  const typo = unifiedMain.slice(0, -1) + (unifiedMain.endsWith('q') ? 'p' : 'q');
  assert.equal((await cleanTipAddress(typo)).ok, false, 'checksum typo detected');
});

test('picture URLs: https only', () => {
  assert.equal(cleanPictureUrl('https://zcash.me/a.png'), 'https://zcash.me/a.png');
  assert.equal(cleanPictureUrl('http://zcash.me/a.png'), null);
  assert.equal(cleanPictureUrl('javascript:alert(1)'), null);
});

test('rate limiter allows N per window, never stores raw IP', () => {
  const rl = createRateLimiter({ limit: 2, windowMs: 1000, secret: 's' });
  assert.equal(rl.hit('1.2.3.4', 0).allowed, true);
  assert.equal(rl.hit('1.2.3.4', 10).allowed, true);
  const blocked = rl.hit('1.2.3.4', 20);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(rl.hit('5.6.7.8', 20).allowed, true, 'other IPs unaffected');
  assert.equal(rl.hit('1.2.3.4', 1500).allowed, true, 'window slides');
});

test('reports: one per reporter, hidden at threshold', () => {
  const db = openDb(':memory:');
  const p = db.createPost({ body: 'x', identityType: 'anonymous' });
  assert.deepEqual(db.report(p.id, 'r1', 2), { added: true, reports: 1, hidden: false });
  assert.deepEqual(db.report(p.id, 'r1', 2), { added: false, reports: 1, hidden: false });
  assert.deepEqual(db.report(p.id, 'r2', 2), { added: true, reports: 2, hidden: true });
  assert.equal(db.listPosts().length, 0);
  db.close();
});

test('old databases get the replies column on open', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'cb-'));
  const file = join(dir, 'old.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE posts (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, body TEXT NOT NULL,
    identity_type TEXT NOT NULL, display_name TEXT, username TEXT, picture TEXT, author_address TEXT, tip_address TEXT,
    reports INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0);
    INSERT INTO posts (created_at, body, identity_type) VALUES (1, 'old post', 'anonymous');`);
  old.close();
  const db = openDb(file);
  const reply = db.createPost({ body: 'new reply', identityType: 'anonymous', parentId: 1 });
  assert.equal(reply.parent_id, 1);
  assert.deepEqual(db.listPosts().map((p) => p.body), ['old post']);
  assert.equal(db.listReplies(1).length, 1);
  db.close();
  rmSync(dir, { recursive: true, force: true });
});
