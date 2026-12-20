// End-to-end API tests, including the full "Sign in with ZcashMe" OIDC+PKCE flow
// against a local mock provider (so no real payment is needed to test).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createApp, loadConfig } from '../server.js';
import { ZcashUtils as Z } from '../src/validate.js';

const UA = Z.bech32Encode('u', Array.from({ length: 140 }, (_, i) => (i * 11 + 1) % 32), 'bech32m');

// ---------- mock ZcashMe (OIDC provider)
let mock, mockUrl;
const issued = new Map(); // code -> {challenge, redirect_uri}
let googleCalls = 0;
let zmCalls = 0;
function startMock() {
  mock = createServer(async (req, res) => {
    const u = new URL(req.url, mockUrl);
    const json = (s, b) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
    if (u.pathname === '/.well-known/openid-configuration') return json(200, {
      issuer: mockUrl, authorization_endpoint: mockUrl + '/auth', token_endpoint: mockUrl + '/token', userinfo_endpoint: mockUrl + '/me',
    });
    if (u.pathname === '/auth') { // pretend the user paid & typed the code: redirect back with a code
      assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(u.searchParams.get('client_id'), 'test-client');
      const code = 'code-' + Math.random().toString(36).slice(2);
      issued.set(code, { challenge: u.searchParams.get('code_challenge'), redirect_uri: u.searchParams.get('redirect_uri') });
      const back = new URL(u.searchParams.get('redirect_uri'));
      back.search = new URLSearchParams({ code, state: u.searchParams.get('state'), iss: mockUrl });
      res.writeHead(302, { location: back.toString() }); return res.end();
    }
    if (u.pathname === '/token' && req.method === 'POST') {
      let body = ''; for await (const c of req) body += c;
      const p = new URLSearchParams(body);
      const rec = issued.get(p.get('code'));
      issued.delete(p.get('code'));
      const ok = rec && rec.redirect_uri === p.get('redirect_uri') &&
        createHash('sha256').update(p.get('code_verifier') || '').digest('base64url') === rec.challenge;
      return ok ? json(200, { access_token: 'at-1', token_type: 'Bearer' }) : json(400, { error: 'invalid_grant' });
    }
    if (u.pathname === '/google' && req.method === 'POST') { // mock Google Cloud Translation v2
      let body = ''; for await (const c of req) body += c;
      const j = JSON.parse(body);
      googleCalls++;
      if (u.searchParams.get('key') !== 'test-key') return json(403, { error: { message: 'bad key' } });
      if (j.q.includes('FAIL')) return json(500, {});
      return json(200, { data: { translations: [{ translatedText: `[${j.source}>${j.target}] ${j.q}` }] } });
    }
    if (u.pathname === '/rate') return json(200, { zcash: { kzt: 310160, usd: 666.17 } }); // mock CoinGecko
    if (u.pathname.startsWith('/api/lookup/')) { // mock zcash.me public directory
      zmCalls++;
      const name = decodeURIComponent(u.pathname.slice(12));
      if (name === 'aigerim') return json(200, { username: 'aigerim', display_name: 'Aigerim', address: UA, address_verified: true, links: [{ platform: 'X', label: 'aig', url: 'https://x.com/aig' }, { platform: 'bad', url: 'javascript:alert(1)' }] });
      if (name === 'newbie') return json(200, { username: 'newbie', display_name: null, address: UA, address_verified: false, links: [] });
      if (name === 'transparent') return json(200, { username: 'transparent', address: 't1notshielded', address_verified: true });
      if (name === 'empty') return json(404, { error: 'no_address' });
      if (name === 'down') return json(503, { error: 'service_unavailable' });
      return json(404, { error: 'not_found' });
    }
    if (u.pathname === '/me') {
      if (req.headers.authorization !== 'Bearer at-1') return json(401, { error: 'invalid_token' });
      return json(200, { sub: UA, zcash_unified_address: UA, name: 'Aigerim', preferred_username: 'aigerim', picture: 'https://example.com/a.png' });
    }
    json(404, {});
  });
  return new Promise((r) => mock.listen(0, '127.0.0.1', () => { mockUrl = `http://127.0.0.1:${mock.address().port}`; r(); }));
}

// ---------- app under test
let app, base;
before(async () => {
  await startMock();
  const port = 0;
  const cfg = loadConfig({ DB_PATH: ':memory:', ZCASHME_ISSUER: mockUrl, ZCASHME_CLIENT_ID: 'test-client', ADMIN_TOKEN: 'admin-secret', DEMO_LOGIN: '1', POST_LIMIT: '80', REPORT_THRESHOLD: '2', GOOGLE_TRANSLATE_API_KEY: 'test-key', GOOGLE_TRANSLATE_URL: mockUrl + '/google', ZCASHME_DIRECTORY_URL: mockUrl, SEAL_ADDRESS: UA, RATE_URL: mockUrl + '/rate' });
  app = createApp(cfg);
  await new Promise((r) => app.server.listen(port, '127.0.0.1', r));
  base = `http://127.0.0.1:${app.server.address().port}`;
  // redirect URI must point at the real port
  cfg.baseUrl = base;
  app.close(); // recreate with the right baseUrl
  app = createApp({ ...cfg, baseUrl: base });
  await new Promise((r) => app.server.listen(Number(new URL(base).port), '127.0.0.1', r));
});
after(async () => { await app.close(); await new Promise((r) => mock.close(r)); });

// Tiny cookie-keeping client
function client() {
  let cookie = '';
  return async function req(path, { method = 'GET', body, headers = {}, follow = false } = {}) {
    const res = await fetch(base + path, {
      method, redirect: 'manual',
      headers: { ...(cookie && { cookie }), ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    const loc = res.headers.get('location');
    if (follow && loc && res.status === 302) {
      if (loc.startsWith(mockUrl)) { // let the "provider" redirect us back
        const r2 = await fetch(loc, { redirect: 'manual' });
        return req(new URL(r2.headers.get('location')).pathname + new URL(r2.headers.get('location')).search, { follow: false });
      }
    }
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = null; }
    return { status: res.status, json, location: loc, headers: res.headers };
  };
}

test('anonymous post stores no author data', async () => {
  const c = client();
  const r = await c('/api/posts', { method: 'POST', body: { body: 'Library wifi is down again', identity: 'anonymous' } });
  assert.equal(r.status, 201);
  assert.equal(r.json.post.identity, 'anonymous');
  assert.equal(r.json.post.displayName, null);
  assert.equal(r.json.post.tipAddress, null);
  const row = app.db.getPost(r.json.post.id);
  assert.equal(row.display_name, null);
  assert.equal(row.author_address, null);
});

test('pseudonym post with shielded tip address is marked unverified', async () => {
  const c = client();
  const r = await c('/api/posts', { method: 'POST', body: { body: 'Selling textbooks', identity: 'pseudonym', pseudonym: 'night_owl', tipAddress: UA } });
  assert.equal(r.status, 201);
  assert.equal(r.json.post.displayName, 'night_owl');
  assert.equal(r.json.post.tipAddress, UA);
  assert.equal(r.json.post.tipAddressVerified, false);
});

test('verified posting requires sign-in', async () => {
  const r = await client()('/api/posts', { method: 'POST', body: { body: 'hi', identity: 'zcashme' } });
  assert.equal(r.status, 401);
});

test('full Sign in with ZcashMe flow (OIDC + PKCE) then verified post', async () => {
  const c = client();
  const start = await c('/auth/login');
  assert.equal(start.status, 302);
  const authUrl = new URL(start.location);
  assert.equal(authUrl.origin, mockUrl);
  assert.equal(authUrl.searchParams.get('scope'), 'openid profile');

  // Browser goes to provider, provider redirects back to /callback
  const r2 = await fetch(start.location, { redirect: 'manual' });
  const cb = new URL(r2.headers.get('location'));
  const done = await c(cb.pathname + cb.search);
  assert.equal(done.status, 302);
  assert.equal(done.location, '/?signedin=1');

  const me = await c('/api/me');
  assert.equal(me.json.user.username, 'aigerim');
  assert.equal(me.json.user.address, UA);
  assert.equal(me.json.user.demo, false);

  const post = await c('/api/posts', { method: 'POST', body: { body: 'Club meeting at 6pm', identity: 'zcashme' } });
  assert.equal(post.status, 201);
  assert.equal(post.json.post.identity, 'zcashme');
  assert.equal(post.json.post.username, 'aigerim');
  assert.equal(post.json.post.tipAddress, UA);
  assert.equal(post.json.post.tipAddressVerified, true);

  // Same user can still post anonymously: nothing links it.
  const anon = await c('/api/posts', { method: 'POST', body: { body: 'secret feedback', identity: 'anonymous' } });
  assert.equal(app.db.getPost(anon.json.post.id).author_address, null);

  // Logout
  await c('/auth/logout', { method: 'POST', body: {} });
  assert.equal((await c('/api/me')).json.user, null);
});

test('callback with forged state is rejected', async () => {
  const c = client();
  await c('/auth/login');
  const r = await c('/callback?code=x&state=forged');
  assert.equal(r.status, 302);
  assert.match(decodeURIComponent(r.location), /Invalid sign-in state/);
  assert.equal((await c('/api/me')).json.user, null);
});

test('callback without a pending login is rejected', async () => {
  const r = await client()('/callback?code=x&state=y');
  assert.match(decodeURIComponent(r.location), /expired/);
});

test('demo login produces DEMO posts, never "verified"', async () => {
  const c = client();
  await c('/auth/demo');
  const r = await c('/api/posts', { method: 'POST', body: { body: 'testing', identity: 'zcashme' } });
  assert.equal(r.json.post.identity, 'demo');
});

test('cross-origin POST is blocked (CSRF)', async () => {
  const r = await client()('/api/posts', { method: 'POST', body: { body: 'x', identity: 'anonymous' }, headers: { origin: 'https://evil.example' } });
  assert.equal(r.status, 403);
});

test('non-JSON POST is rejected', async () => {
  const res = await fetch(base + '/api/posts', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'body=x' });
  assert.equal(res.status, 415);
});

test('honeypot catches bots', async () => {
  const r = await client()('/api/posts', { method: 'POST', body: { body: 'buy now', identity: 'anonymous', website: 'spam.com' } });
  assert.equal(r.status, 400);
});

test('reports hide a post after threshold, one per session', async () => {
  const p = (await client()('/api/posts', { method: 'POST', body: { body: 'spam spam', identity: 'anonymous' } })).json.post;
  const a = client(), b = client();
  assert.equal((await a(`/api/posts/${p.id}/report`, { method: 'POST', body: {} })).json.reports, 1);
  assert.equal((await a(`/api/posts/${p.id}/report`, { method: 'POST', body: {} })).json.added, false);
  assert.equal((await b(`/api/posts/${p.id}/report`, { method: 'POST', body: {} })).json.hidden, true);
  const list = (await a('/api/posts')).json.posts;
  assert.ok(!list.some((x) => x.id === p.id));
});

test('admin delete needs the token', async () => {
  const p = (await client()('/api/posts', { method: 'POST', body: { body: 'bad', identity: 'anonymous' } })).json.post;
  assert.equal((await client()(`/api/posts/${p.id}`, { method: 'DELETE' })).status, 401);
  assert.equal((await client()(`/api/posts/${p.id}`, { method: 'DELETE', headers: { authorization: 'Bearer wrong-secret!' } })).status, 401);
  assert.equal((await client()(`/api/posts/${p.id}`, { method: 'DELETE', headers: { authorization: 'Bearer admin-secret' } })).status, 200);
});

test('static files cannot escape public/', async () => {
  const res = await fetch(base + '/..%2fserver.js');
  assert.equal(res.status, 403);
  const ok = await fetch(base + '/');
  assert.match(ok.headers.get('content-security-policy'), /default-src 'self'/);
});

test('replies: each reply picks its own identity and is listed under its post', async () => {
  const c = client();
  const post = (await c('/api/posts', { method: 'POST', body: { body: 'Who has the calculus notes?', identity: 'anonymous' } })).json.post;
  const r1 = await c('/api/posts', { method: 'POST', body: { body: 'I do!', identity: 'pseudonym', pseudonym: 'math_cat', parentId: post.id } });
  assert.equal(r1.status, 201);
  assert.equal(r1.json.post.parentId, post.id);
  const r2 = await c('/api/posts', { method: 'POST', body: { body: 'Me too', identity: 'anonymous', parentId: post.id } });
  // A reply to a reply goes under the original post (one level deep).
  const r3 = await c('/api/posts', { method: 'POST', body: { body: 'Thanks', identity: 'anonymous', parentId: r1.json.post.id } });
  assert.equal(r3.json.post.parentId, post.id);

  const list = (await c('/api/posts')).json.posts;
  assert.ok(!list.some((p) => p.id === r1.json.post.id), 'replies are not top-level posts');
  const listed = list.find((p) => p.id === post.id);
  assert.deepEqual(listed.replies.map((x) => x.id), [r1.json.post.id, r2.json.post.id, r3.json.post.id]);
  assert.equal(listed.replies[0].displayName, 'math_cat');
  assert.equal(listed.replies[1].displayName, null);
});

test('verified-only thread: only a signed-in wallet can reply, even to a reply', async () => {
  const c = client();
  // An anonymous author can open a thread where only verified accounts answer.
  const post = (await c('/api/posts', { method: 'POST', body: { body: 'Is the dean really cancelling exams?', identity: 'anonymous', verifiedOnly: true } })).json.post;
  assert.equal(post.verifiedOnly, true);
  const msg = 'Only verified accounts can reply in this thread';
  for (const body of [
    { body: 'rumour', identity: 'anonymous', parentId: post.id },
    { body: 'rumour', identity: 'pseudonym', pseudonym: 'gossip', parentId: post.id },
    { body: 'fake', identity: 'zcashme', parentId: post.id }, // not signed in
  ]) {
    const r = await c('/api/posts', { method: 'POST', body });
    assert.equal(r.status, 403);
    assert.equal(r.json.error, msg);
  }
  const v = client();
  await v('/auth/demo');
  const ok = await v('/api/posts', { method: 'POST', body: { body: 'No, see the official letter', identity: 'zcashme', parentId: post.id } });
  assert.equal(ok.status, 201);
  assert.equal(ok.json.post.verifiedOnly, false, 'the flag belongs to the thread, not to replies');
  // A reply to that reply goes to the same thread, so the rule still applies.
  const sneaky = await c('/api/posts', { method: 'POST', body: { body: 'lol', identity: 'anonymous', parentId: ok.json.post.id } });
  assert.equal(sneaky.status, 403);
  // Signed in but choosing to stay anonymous is not allowed here either.
  const anonSigned = await v('/api/posts', { method: 'POST', body: { body: 'shh', identity: 'anonymous', parentId: post.id } });
  assert.equal(anonSigned.status, 403);

  const listed = (await c('/api/posts')).json.posts.find((p) => p.id === post.id);
  assert.equal(listed.verifiedOnly, true);
  assert.deepEqual(listed.replies.map((r) => r.identity), ['demo']);
  // Normal threads stay open, and only true turns the lock on.
  const open = (await c('/api/posts', { method: 'POST', body: { body: 'Open thread', identity: 'anonymous', verifiedOnly: 'yes' } })).json.post;
  assert.equal(open.verifiedOnly, false);
});

test('zcash.me: tips go to the address the profile published, typed addresses are ignored, failures are clear', async () => {
  const c = client();
  const post = (await c('/api/posts', { method: 'POST', body: { body: 'Selling notes', identity: 'pseudonym', pseudonym: 'aig_notes', tipAddress: 'https://zcash.me/aigerim' } })).json.post;
  assert.equal(post.tipAddress, UA);
  assert.deepEqual(post.tipProfile, { username: 'aigerim', addressVerified: true });
  assert.equal(post.tipAddressVerified, false, 'a pseudonym is still not a verified author');
  const listed = (await c('/api/posts')).json.posts.find((p) => p.id === post.id);
  assert.deepEqual(listed.tipProfile, { username: 'aigerim', addressVerified: true });

  const unverified = (await c('/api/posts', { method: 'POST', body: { body: 'Hi', identity: 'pseudonym', pseudonym: 'newbie_1', tipAddress: '@newbie' } })).json.post;
  assert.deepEqual(unverified.tipProfile, { username: 'newbie', addressVerified: false });

  const cases = [['zcash.me/ghost', 400, 'zcash.me profile not found'], ['zcash.me/empty', 400, 'This zcash.me profile has no address'],
    ['zcash.me/down', 503, 'zcash.me is unavailable, try again later'], ['zcash.me/transparent', 400, 'The zcash.me address is not a shielded address']];
  for (const [tipAddress, status, error] of cases) {
    const r = await c('/api/posts', { method: 'POST', body: { body: 'x', identity: 'pseudonym', pseudonym: 'tester', tipAddress } });
    assert.equal(r.status, status, tipAddress);
    assert.equal(r.json.error, error);
  }

  const preview = await c('/api/zcashme/aigerim');
  assert.equal(preview.status, 200);
  assert.equal(preview.json.profile.address, UA);
  assert.deepEqual(preview.json.profile.links, [{ platform: 'X', label: 'aig', url: 'https://x.com/aig' }], 'only https links pass');
  assert.equal((await c('/api/zcashme/ghost')).status, 400);
  assert.equal((await c('/api/zcashme/..%2Fadmin')).status, 400);
  // a plain address still works as before (no zcash.me involved)
  const plain = (await c('/api/posts', { method: 'POST', body: { body: 'plain', identity: 'pseudonym', pseudonym: 'plain_one', tipAddress: UA } })).json.post;
  assert.equal(plain.tipProfile, null);
});

test('sealed answers: only the author attaches a txid, once; tampering with the stored text is detected', async () => {
  const author = client(); const other = client();
  await author('/auth/demo');
  const post = (await author('/api/posts', { method: 'POST', body: { body: 'Exams are NOT moved. Official.', identity: 'zcashme' } })).json.post;
  assert.equal(post.seal, null);

  const info = (await author(`/api/posts/${post.id}/seal`)).json;
  assert.match(info.hash, /^[0-9a-f]{64}$/);
  assert.equal(info.hash, createHash('sha256').update(info.canonical).digest('hex'), 'fingerprint = sha256(canonical)');
  assert.equal(info.memo, `CampusBoard seal #${post.id} sha256:${info.hash}`);
  assert.equal(info.target.kind, 'board');
  assert.equal(info.canSeal, true);
  assert.equal((await other(`/api/posts/${post.id}/seal`)).json.canSeal, false);

  const txid = 'ab'.repeat(32);
  assert.equal((await other(`/api/posts/${post.id}/seal`, { method: 'POST', body: { txid } })).status, 403);
  assert.equal((await author(`/api/posts/${post.id}/seal`, { method: 'POST', body: { txid: 'nope' } })).json.error, 'Invalid transaction ID');
  const sealed = await author(`/api/posts/${post.id}/seal`, { method: 'POST', body: { txid: txid.toUpperCase() } });
  assert.equal(sealed.status, 200);
  assert.deepEqual({ txid: sealed.json.post.seal.txid, hash: sealed.json.post.seal.hash }, { txid, hash: info.hash });
  assert.equal((await author(`/api/posts/${post.id}/seal`, { method: 'POST', body: { txid: 'cd'.repeat(32) } })).status, 409);

  let check = (await other(`/api/posts/${post.id}/seal`)).json;
  assert.equal(check.seal.intact, true);
  assert.match(check.seal.explorer, new RegExp(`/transactions/${txid}$`));
  // Someone with database access quietly edits the post: the seal no longer matches.
  app.db.raw.prepare('UPDATE posts SET body = ? WHERE id = ?').run('Exams ARE moved.', post.id);
  check = (await other(`/api/posts/${post.id}/seal`)).json;
  assert.equal(check.seal.intact, false);
  assert.equal(check.memo, `CampusBoard seal #${post.id} sha256:${info.hash}`, 'memo still shows the sealed fingerprint');

  // The downloadable proof checks out offline with the verify script (until the text was tampered with above).
  const proofRes = await other(`/api/posts/${post.id}/proof`);
  assert.equal(proofRes.status, 200);
  assert.match(proofRes.headers.get('content-disposition'), /campus-board-seal-\d+\.json/);
  const proof = proofRes.json;
  assert.equal(proof.sha256, info.hash);
  assert.equal(proof.zcash.txid, txid);
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { execFileSync } = await import('node:child_process');
  const dir = mkdtempSync(join(tmpdir(), 'cb-proof-'));
  const good = { ...proof, post: { ...proof.post, body: 'Exams are NOT moved. Official.' } };
  good.canonical = JSON.stringify(['campus-board-seal-v1', good.post.id, good.post.createdAt, good.post.identity, good.post.username, good.post.body]);
  writeFileSync(join(dir, 'good.json'), JSON.stringify(good));
  const out = execFileSync(process.execPath, ['scripts/verify-proof.js', join(dir, 'good.json')], { encoding: 'utf8' });
  assert.doesNotMatch(out, /❌/);
  writeFileSync(join(dir, 'bad.json'), JSON.stringify(proof)); // body was changed in the DB, fingerprint was not
  assert.throws(() => execFileSync(process.execPath, ['scripts/verify-proof.js', join(dir, 'bad.json')], { stdio: 'pipe' }), 'tampered proof fails');
  assert.equal((await other(`/api/posts/999999/proof`)).status, 404);

  // Anonymous and pseudonymous posts have no account to prove authorship: they cannot be sealed.
  const anon = (await other('/api/posts', { method: 'POST', body: { body: 'anon', identity: 'anonymous' } })).json.post;
  assert.equal((await other(`/api/posts/${anon.id}/seal`, { method: 'POST', body: { txid } })).status, 403);
});

test('GET /api/rate returns the server-side ZEC price in tenge', async () => {
  const r = await client()('/api/rate');
  assert.equal(r.status, 200);
  assert.equal(r.json.zecKzt, 310160);
  assert.equal(r.json.source, 'coingecko');
});

test('replies to missing or hidden posts are rejected', async () => {
  const c = client();
  assert.equal((await c('/api/posts', { method: 'POST', body: { body: 'hi', identity: 'anonymous', parentId: 999999 } })).status, 404);
  assert.equal((await c('/api/posts', { method: 'POST', body: { body: 'hi', identity: 'anonymous', parentId: '1' } })).status, 404);
  const p = (await c('/api/posts', { method: 'POST', body: { body: 'to hide', identity: 'anonymous' } })).json.post;
  await c(`/api/posts/${p.id}`, { method: 'DELETE', headers: { authorization: 'Bearer admin-secret' } });
  assert.equal((await c('/api/posts', { method: 'POST', body: { body: 'hi', identity: 'anonymous', parentId: p.id } })).status, 404);
});

test('a reported reply disappears but its post stays', async () => {
  const c = client();
  const post = (await c('/api/posts', { method: 'POST', body: { body: 'Club fair on Friday', identity: 'anonymous' } })).json.post;
  const reply = (await c('/api/posts', { method: 'POST', body: { body: 'spam reply', identity: 'anonymous', parentId: post.id } })).json.post;
  for (const r of [client(), client()]) await r(`/api/posts/${reply.id}/report`, { method: 'POST', body: {} });
  const listed = (await c('/api/posts')).json.posts.find((p) => p.id === post.id);
  assert.ok(listed, 'post still listed');
  assert.equal(listed.replies.length, 0);
});

test('page, fonts and QR library are served locally (no third-party scripts, styles or fonts)', async () => {
  const c = client();
  const page = await c('/');
  const csp = page.headers.get('content-security-policy');
  for (const d of ['script-src', 'style-src', 'font-src'])
    assert.match(csp, new RegExp(`${d} 'self';`), `${d} allows only this server`);
  const font = await c('/fonts/onest-cyrillic-ext-wght-normal.woff2');
  assert.equal(font.status, 200);
  assert.equal(font.headers.get('content-type'), 'font/woff2');
  assert.equal((await c('/vendor/qrcode.js')).status, 200);
});

test('boards: posts go to a board, the feed can be filtered, replies stay on their post\'s board', async () => {
  const c = client();
  const m = (await c('/api/posts', { method: 'POST', body: { body: 'Selling a desk lamp', identity: 'anonymous', board: 'market' } })).json.post;
  assert.equal(m.board, 'market');
  const g = (await c('/api/posts', { method: 'POST', body: { body: 'No board given', identity: 'anonymous' } })).json.post;
  assert.equal(g.board, 'campus', 'default board');
  assert.equal((await c('/api/posts', { method: 'POST', body: { body: 'x', identity: 'anonymous', board: 'secret' } })).status, 400);
  const r = (await c('/api/posts', { method: 'POST', body: { body: 'How much?', identity: 'anonymous', parentId: m.id, board: 'clubs' } })).json.post;
  assert.equal(r.board, 'market', 'reply ignores board and follows its post');

  const market = (await c('/api/posts?board=market')).json;
  assert.ok(market.posts.every((p) => p.board === 'market'));
  assert.ok(market.posts.some((p) => p.id === m.id));
  assert.ok(market.boardCounts.market >= 1);
  const all = (await c('/api/posts?board=nonsense')).json.posts;
  assert.ok(all.some((p) => p.id === g.id) && all.some((p) => p.id === m.id), 'unknown board = all');
});

test('translation: server translates public post text, caches it, and reports what it can do', async () => {
  const c = client();
  const me = (await c('/api/me')).json;
  assert.deepEqual(me.translate, { provider: 'google', kazakh: true });
  const p = (await c('/api/posts', { method: 'POST', body: { body: 'Кітапханада Wi-Fi тағы істемейді', identity: 'anonymous' } })).json.post;
  assert.equal(p.lang, 'kk');
  const before = googleCalls;
  const r1 = await c(`/api/posts/${p.id}/translation?to=ru`);
  assert.equal(r1.status, 200);
  assert.equal(r1.json.text, '[kk>ru] Кітапханада Wi-Fi тағы істемейді');
  const r2 = await c(`/api/posts/${p.id}/translation?to=ru`);
  assert.equal(r2.json.provider, 'cache');
  assert.equal(googleCalls, before + 1, 'second request served from the database');

  assert.equal((await c(`/api/posts/${p.id}/translation?to=kk`)).status, 400, 'same language');
  assert.equal((await c(`/api/posts/${p.id}/translation?to=de`)).status, 400, 'unknown language');
  assert.equal((await c('/api/posts/999999/translation?to=ru')).status, 404);
  const bad = (await c('/api/posts', { method: 'POST', body: { body: 'Please FAIL this one', identity: 'anonymous' } })).json.post;
  const r3 = await c(`/api/posts/${bad.id}/translation?to=ru`);
  assert.equal(r3.status, 502);
  assert.equal(r3.json.unavailable, true);
});

test('protected pseudonyms: the first signed post binds the name to a browser key, then only that key may use it', async () => {
  const { generateKeyPairSync, sign } = await import('node:crypto');
  const { pseudonymMessage } = await import('../src/pseudokey.js');
  const mk = () => { const { publicKey, privateKey } = generateKeyPairSync('ed25519'); return { x: publicKey.export({ format: 'jwk' }).x, privateKey }; };
  const signed = (k, fields, ts = Date.now()) => ({ publicKey: k.x, ts,
    signature: sign(null, Buffer.from(pseudonymMessage({ parentId: null, board: null, ...fields, ts })), k.privateKey).toString('base64url') });
  const c = client();
  const post = (b) => c('/api/posts', { method: 'POST', body: b });
  const owner = mk(), thief = mk();

  const r1 = await post({ body: 'First post as owl', identity: 'pseudonym', pseudonym: 'Quiet_Owl', pseudonymKey: signed(owner, { pseudonym: 'Quiet_Owl', body: 'First post as owl' }) });
  assert.equal(r1.status, 201);
  assert.match(r1.json.post.keyFp, /^[0-9a-f]{8}$/);
  const fp = r1.json.post.keyFp;

  // Same name in another case, no signature: refused. Another key: refused. A signature over other text: refused.
  assert.equal((await post({ body: 'I am the owl', identity: 'pseudonym', pseudonym: 'quiet_owl' })).status, 403);
  assert.equal((await post({ body: 'I am the owl', identity: 'pseudonym', pseudonym: 'quiet_owl', pseudonymKey: signed(thief, { pseudonym: 'quiet_owl', body: 'I am the owl' }) })).status, 403);
  assert.equal((await post({ body: 'Changed text', identity: 'pseudonym', pseudonym: 'Quiet_Owl', pseudonymKey: signed(owner, { pseudonym: 'Quiet_Owl', body: 'Original text' }) })).status, 400);
  assert.equal((await post({ body: 'Old one', identity: 'pseudonym', pseudonym: 'Quiet_Owl', pseudonymKey: signed(owner, { pseudonym: 'Quiet_Owl', body: 'Old one' }, Date.now() - 3600_000) })).status, 400, 'stale signature');

  // The owner can reply under the name too; the reply carries the same fingerprint.
  const r2 = await post({ body: 'Owl again', identity: 'pseudonym', pseudonym: 'Quiet_Owl', parentId: r1.json.post.id,
    pseudonymKey: signed(owner, { pseudonym: 'Quiet_Owl', body: 'Owl again', parentId: r1.json.post.id }) });
  assert.equal(r2.status, 201);
  assert.equal(r2.json.post.keyFp, fp);

  // Names nobody has protected still work without a key (and show no fingerprint).
  const r3 = await post({ body: 'Unprotected', identity: 'pseudonym', pseudonym: 'free_name_1' });
  assert.equal(r3.status, 201);
  assert.equal(r3.json.post.keyFp, null);
  // Anonymous posts never get a fingerprint, even if a key is sent.
  const r4 = await post({ body: 'Anon', identity: 'anonymous', pseudonymKey: signed(owner, { pseudonym: 'x', body: 'Anon' }) });
  assert.equal(r4.json.post.keyFp, null);
});

test('privacy: the database has no column for personal data and stores no IP, user agent or forwarded address', async () => {
  // Schema: no table may grow a column for network or contact data. A new column with such a name fails here.
  const forbidden = /(^|_)(ip|ips|ip_?addr(ess)?|remote|email|e_?mail|phone|tel|user_?agent|ua|device|geo|lat|lon|lng|location|city|country|cookie)($|_)/i;
  const tables = app.db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((r) => r.name);
  assert.ok(tables.includes('posts') && tables.includes('reports') && tables.includes('pseudonym_keys'));
  for (const table of tables) {
    for (const col of app.db.raw.prepare(`PRAGMA table_info(${table})`).all())
      assert.doesNotMatch(col.name, forbidden, `${table}.${col.name} looks like personal data`);
  }
  // Data: post, reply and report with tell-tale headers, then search every stored value for them.
  const c = client();
  const marks = { 'user-agent': 'TellTaleBrowser/9.9', 'x-forwarded-for': '203.0.113.77', 'x-real-ip': '198.51.100.5' };
  const p = await c('/api/posts', { method: 'POST', headers: marks, body: { body: 'Privacy probe post', identity: 'anonymous' } });
  assert.equal(p.status, 201);
  const r = await c('/api/posts', { method: 'POST', headers: marks, body: { body: 'Privacy probe reply', identity: 'pseudonym', pseudonym: 'probe_fox', parentId: p.json.post.id } });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  const rep = await c(`/api/posts/${p.json.post.id}/report`, { method: 'POST', headers: marks, body: {} });
  assert.equal(rep.status, 200, JSON.stringify(rep.json));
  const needles = ['TellTaleBrowser', '203.0.113.77', '198.51.100.5', '127.0.0.1', '::1', '::ffff:'];
  for (const table of tables) {
    for (const row of app.db.raw.prepare(`SELECT * FROM ${table}`).all()) {
      for (const [col, v] of Object.entries(row)) {
        if (typeof v !== 'string') continue;
        for (const n of needles) assert.ok(!v.includes(n), `${table}.${col} contains "${n}"`);
      }
    }
  }
});
