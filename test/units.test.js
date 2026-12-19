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
  assert.equal(db.listPosts()[0].board, 'campus', 'old posts land on the general board');
  assert.equal(db.listPosts()[0].verified_only, 0, 'old threads stay open to everyone');
  assert.equal(db.listReplies(1).length, 1);
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

test('zcash.me: handle parsing and directory lookups (cache, outages not cached, safe links)', async () => {
  const { parseZcashMeHandle, createZcashMeDirectory } = await import('../src/zcashme-directory.js');
  assert.equal(parseZcashMeHandle('zcash.me/yoshi'), 'yoshi');
  assert.equal(parseZcashMeHandle('https://www.zcash.me/Yoshi/'), 'Yoshi');
  assert.equal(parseZcashMeHandle('@julian-1782'), 'julian-1782');
  for (const bad of ['u1abc', 'yoshi', 'zcash.me/', 'zcash.me/a/b', 'evil.com/zcash.me/x', 'zcash.me/..', '@a b', null]) assert.equal(parseZcashMeHandle(bad), null, String(bad));

  let calls = 0; let mode = 'ok';
  const fetchImpl = async (url) => {
    calls++;
    assert.match(url, /^https:\/\/dir\.test\/api\/lookup\//);
    if (mode === 'down') throw new Error('offline');
    if (url.endsWith('/ghost')) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404 });
    return new Response(JSON.stringify({ username: 'yoshi', display_name: 'Y', address: ' u1x ', address_verified: true,
      links: [{ platform: 'X', label: 'y', url: 'https://x.com/y' }, { platform: 'bad', url: 'http://plain.example' }] }), { status: 200 });
  };
  const dir = createZcashMeDirectory({ baseUrl: 'https://dir.test/', fetchImpl });
  const a = await dir.lookup('Yoshi');
  assert.deepEqual(a, { ok: true, profile: { username: 'yoshi', displayName: 'Y', address: 'u1x', addressVerified: true, links: [{ platform: 'X', label: 'y', url: 'https://x.com/y' }] } });
  await dir.lookup('yoshi');
  assert.equal(calls, 1, 'second lookup comes from the cache');
  assert.deepEqual(await dir.lookup('ghost'), { ok: false, code: 'not_found' });
  mode = 'down';
  assert.deepEqual(await dir.lookup('other'), { ok: false, code: 'unavailable' });
  mode = 'ok';
  assert.equal((await dir.lookup('other')).ok, true, 'an outage is not cached');
  assert.equal(dir.profileUrl('yoshi'), 'https://dir.test/yoshi');
});

test('ZEC/KZT rate: live value cached, stale kept over fallback, tenge converted to whole zatoshis', async () => {
  const { createRates, kztToZec } = await import('../src/rates.js');
  let calls = 0; let mode = 'ok';
  const fetchImpl = async () => {
    calls++;
    if (mode === 'down') throw new Error('offline');
    return new Response(JSON.stringify({ zcash: { kzt: 310160, usd: 666.17 } }), { status: 200 });
  };
  const r = createRates({ fetchImpl, ttlMs: 0, fallbackKzt: 250000 });
  assert.equal((await r.get()).kzt, 310160);
  mode = 'down';
  const stale = await r.get();
  assert.equal(stale.kzt, 310160, 'an outage keeps the last live rate, not the fallback');
  assert.equal(calls, 2);
  const onlyFallback = createRates({ fetchImpl, fallbackKzt: 250000 });
  assert.deepEqual([(await onlyFallback.get()).kzt, (await onlyFallback.get()).source], [250000, 'fallback']);
  assert.equal(await createRates({ fetchImpl }).get(), null, 'no rate at all -> null');
  assert.equal(kztToZec(1000, 310160), '0.00322414');
  assert.equal(kztToZec(0.0001, 310160), '0.00000001', 'never below 1 zatoshi');
  assert.equal(kztToZec(0, 310160), null);
});

test('demo seed: valid content, honest identities, no invented tip addresses', async () => {
  const { seed, DEMO_POSTS } = await import('../scripts/demo-content.js');
  const { BOARDS } = await import('../src/validate.js');
  const db = openDb(':memory:');
  const n = seed(db);
  const rows = db.raw.prepare('SELECT * FROM posts').all();
  assert.equal(rows.length, n);
  assert.ok(n >= 20);
  for (const r of rows) {
    assert.ok(cleanBody(r.body).ok, r.body);
    if (r.identity_type === 'pseudonym') assert.ok(cleanPseudonym(r.display_name).ok, r.display_name);
    assert.notEqual(r.identity_type, 'zcashme', 'seed never fakes a verified author');
    assert.equal(r.tip_address, null);
    assert.equal(r.author_address, null);
    assert.ok(BOARDS.includes(r.board));
  }
  for (const b of BOARDS) assert.ok(DEMO_POSTS.some((p) => p.board === b), `board ${b} has demo posts`);
  const listed = db.listPosts();
  assert.equal(listed.length, DEMO_POSTS.length);
  assert.ok(listed[0].created_at > listed.at(-1).created_at, 'newest first');

  const db2 = openDb(':memory:');
  seed(db2, { tipAddress: unifiedMain });
  assert.ok(db2.raw.prepare('SELECT COUNT(*) AS n FROM posts WHERE tip_address = ?').get(unifiedMain).n > 0);
  db.close(); db2.close();
});

test('translator: language guess, splitting, MyMemory without Kazakh', async () => {
  const { detectLang, splitForTranslation, createTranslator } = await import('../src/translate.js');
  assert.equal(detectLang('Асханадағы баға тағы көтерілді'), 'kk');
  assert.equal(detectLang('Отдам холодильник'), 'ru');
  assert.equal(detectLang('Lost a black umbrella'), 'en');

  const long = ('Это предложение для проверки. ').repeat(40).trim();
  const parts = splitForTranslation(long, 450);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((x) => Buffer.byteLength(x) <= 450));
  assert.equal(parts.join(' '), long);

  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const q = new URL(url).searchParams.get('q');
    return new Response(JSON.stringify({ responseStatus: 200, responseData: { translatedText: 'RU: ' + q + ' &amp; &#39;ok&#39;' } }));
  };
  const mm = createTranslator({ fetchImpl, mymemoryUrl: 'http://mock/get' });
  assert.equal(mm.name, 'mymemory');
  assert.equal(mm.supports('en', 'ru'), true);
  assert.equal(mm.supports('kk', 'ru'), false, 'MyMemory has no Kazakh');
  assert.equal(await mm.translate('Hello', 'en', 'ru'), "RU: Hello & 'ok'");
  await assert.rejects(mm.translate('Сәлем', 'kk', 'ru'));
  assert.equal(calls.length, 1, 'unsupported pair never calls the provider');

  assert.equal(createTranslator({ apiKey: 'k' }).name, 'google');
  assert.equal(createTranslator({ provider: 'off' }).enabled, false);
});
