// Campus Board: a message board where each post chooses its identity level:
//   anonymous · pseudonym · verified Zcash (Sign in with ZcashMe)  — plus ZEC tips (ZIP-321).
// Zero npm dependencies: node:http + node:sqlite.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { openDb, MAX_REPLIES } from './src/db.js';
import { createTranslator, detectLang, TRANSLATE_LANGS } from './src/translate.js';
import { verifyPseudonymSig } from './src/pseudokey.js';
import { createOidcClient } from './src/oidc.js';
import { createSessionStore } from './src/sessions.js';
import { createRateLimiter } from './src/ratelimit.js';
import { createZcashMeDirectory, parseZcashMeHandle } from './src/zcashme-directory.js';
import { createRates } from './src/rates.js';
import { sealCanonical, sealHash, sealMemo, cleanTxid, explorerTxUrl } from './src/seal.js';
import { cleanBody, cleanPseudonym, cleanTipAddress, cleanPictureUrl, cleanBoard, BOARDS, ZcashUtils } from './src/validate.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_DIR = join(ROOT, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

export function loadConfig(env = process.env) {
  const port = Number(env.PORT || 3000);
  const baseUrl = (env.BASE_URL || `http://localhost:${port}`).replace(/\/$/, '');
  return {
    port,
    baseUrl,
    dbPath: env.DB_PATH || join(ROOT, 'data', 'board.db'),
    issuer: env.ZCASHME_ISSUER || 'https://auth.zcash.me',
    clientId: env.ZCASHME_CLIENT_ID || '',
    adminToken: env.ADMIN_TOKEN || '',
    demoLogin: env.DEMO_LOGIN === '1',
    reportThreshold: Number(env.REPORT_THRESHOLD || 3),
    postLimit: Number(env.POST_LIMIT || 5),
    postWindowMs: Number(env.POST_WINDOW_SEC || 600) * 1000,
    secret: env.APP_SECRET || randomBytes(32).toString('hex'),
    // Translation of post text: google (needs key, supports Kazakh) | mymemory (no key, en<->ru) | off
    translateProvider: env.TRANSLATE_PROVIDER || '',
    googleTranslateKey: env.GOOGLE_TRANSLATE_API_KEY || '',
    googleTranslateUrl: env.GOOGLE_TRANSLATE_URL || undefined,
    mymemoryUrl: env.MYMEMORY_URL || undefined,
    // Public zcash.me directory (key-less /api/lookup) used for "tips go to zcash.me/name".
    zcashmeDirectoryUrl: env.ZCASHME_DIRECTORY_URL || 'https://zcash.me',
    // Sealed answers: shielded address of the board that receives seal transactions (its viewing key can be
    // published so anyone can read the memos). Without it, verified authors seal to their own address.
    sealAddress: env.SEAL_ADDRESS || '',
    sealAmount: env.SEAL_AMOUNT || '0.0001',
    // ZEC price in tenge for tips sized in ₸ (server-side CoinGecko, cached 10 min).
    rateUrl: env.RATE_URL || undefined,
    rateFallbackKzt: Number(env.ZEC_KZT_FALLBACK) || 0,
  };
}

/** Shape a DB row for the public API. Never exposes reporters or internal counters. */
export function publicPost(row) {
  const verified = row.identity_type === 'zcashme';
  return {
    id: row.id,
    createdAt: row.created_at,
    body: row.body,
    identity: row.identity_type,
    displayName: row.identity_type === 'anonymous' ? null : row.display_name,
    username: verified || row.identity_type === 'demo' ? row.username : null,
    picture: verified ? row.picture : null,
    tipAddress: row.author_address || row.tip_address || null,
    tipAddressVerified: Boolean(row.author_address),
    parentId: row.parent_id ?? null,
    board: row.board || 'campus',
    verifiedOnly: !row.parent_id && Boolean(row.verified_only),
    // Tips of this pseudonym post go to the address published on zcash.me/<tipProfile>.
    tipProfile: row.tip_profile ? { username: row.tip_profile, addressVerified: Boolean(row.tip_profile_verified) } : null,
    // Protected pseudonym: fingerprint of the browser key that signed this post.
    keyFp: row.identity_type === 'pseudonym' ? row.pseudonym_fp ?? null : null,
    // Sealed: the author attached a Zcash txid whose memo carries this fingerprint.
    seal: row.seal_txid ? { txid: row.seal_txid, hash: row.seal_hash, sealedAt: row.sealed_at } : null,
    lang: detectLang(row.body),
  };
}

export function createApp(config, { fetchImpl = fetch } = {}) {
  const db = openDb(config.dbPath);
  const sessions = createSessionStore({ secure: config.baseUrl.startsWith('https://') });
  const oidc = createOidcClient({ issuer: config.issuer, clientId: config.clientId, redirectUri: `${config.baseUrl}/callback`, fetchImpl });
  const postLimiter = createRateLimiter({ limit: config.postLimit, windowMs: config.postWindowMs, secret: config.secret });
  const reportLimiter = createRateLimiter({ limit: 20, windowMs: 3600_000, secret: config.secret });
  const translateLimiter = createRateLimiter({ limit: 300, windowMs: 3600_000, secret: config.secret });
  const translator = createTranslator({
    provider: config.translateProvider, apiKey: config.googleTranslateKey,
    googleUrl: config.googleTranslateUrl, mymemoryUrl: config.mymemoryUrl, fetchImpl,
  });
  const directory = createZcashMeDirectory({ baseUrl: config.zcashmeDirectoryUrl, fetchImpl });
  const rates = createRates({ url: config.rateUrl, fetchImpl, fallbackKzt: config.rateFallbackKzt });
  const lookupLimiter = createRateLimiter({ limit: 120, windowMs: 3600_000, secret: config.secret });
  const translating = new Map();
  const translateFailed = new Map(); // `${id}:${to}` -> retry-after time; a failing provider is not asked again on every page load // "postId:lang" -> Promise, so parallel readers share one provider call
  const demoAddress = ZcashUtils.bech32Encode('utest', Array.from({ length: 140 }, (_, i) => (i * 13 + 5) % 32), 'bech32m');
  const expectedOrigin = new URL(config.baseUrl).origin;

  // ---------- helpers
  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
    res.end(JSON.stringify(body));
  };
  const redirect = (res, location) => { res.writeHead(302, { location, 'cache-control': 'no-store' }); res.end(); };
  const clientIp = (req) => req.socket.remoteAddress || 'unknown';

  async function readJson(req, max = 8 * 1024) {
    if (!(req.headers['content-type'] || '').startsWith('application/json')) throw httpError(415, 'Expected JSON');
    let size = 0; const chunks = [];
    for await (const c of req) { size += c.length; if (size > max) throw httpError(413, 'Request too large'); chunks.push(c); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw httpError(400, 'Invalid JSON'); }
  }
  function httpError(status, message) { return Object.assign(new Error(message), { status }); }

  // CSRF defence for state-changing requests: same-origin check (SameSite=Lax cookie + JSON-only bodies too).
  function checkOrigin(req) {
    const origin = req.headers.origin;
    if (origin && origin !== expectedOrigin) throw httpError(403, 'Cross-origin request blocked');
  }

  function sessionUser(req, res) { return sessions.get(req, res).data.user || null; }

  // ---------- API handlers
  async function createPost(req, res) {
    checkOrigin(req);
    const input = await readJson(req);
    const body = cleanBody(input.body);
    if (!body.ok) return send(res, 400, { error: body.error });
    if (input.website) return send(res, 400, { error: 'Spam detected' }); // honeypot field

    const rl = postLimiter.hit(clientIp(req));
    if (!rl.allowed) return send(res, 429, { error: `Too many posts. Try again in ${rl.retryAfterSec}s.` }, { 'retry-after': String(rl.retryAfterSec) });

    // Replies are one level deep: a reply to a reply is attached to the original post.
    // A reply always lives on the board of its post.
    let parentId = null;
    let board;
    if (input.parentId !== undefined && input.parentId !== null) {
      const parent = Number.isSafeInteger(input.parentId) ? db.getPost(input.parentId) : null;
      if (!parent || parent.hidden) return send(res, 404, { error: 'Post not found' });
      parentId = parent.parent_id ?? parent.id;
      if (db.countReplies(parentId) >= MAX_REPLIES) return send(res, 400, { error: 'This post has too many replies' });
      board = parent.board;
      // Verified-only thread: replies must come from a signed-in wallet (ZcashMe, or the labelled demo account).
      const root = parentId === parent.id ? parent : db.getPost(parentId);
      if (root.verified_only && (input.identity !== 'zcashme' || !sessionUser(req, res)))
        return send(res, 403, { error: 'Only verified accounts can reply in this thread' });
    } else {
      const b = cleanBoard(input.board);
      if (!b.ok) return send(res, 400, { error: b.error });
      board = b.value;
    }

    const identity = input.identity;
    // Any author, even an anonymous one, may open a thread where only verified accounts can answer.
    const verifiedOnly = parentId === null && input.verifiedOnly === true;
    const p = { body: body.value, identityType: identity, parentId, board, verifiedOnly };
    if (identity === 'anonymous') {
      // Nothing about the author is stored, even when signed in.
    } else if (identity === 'pseudonym') {
      const name = cleanPseudonym(input.pseudonym);
      if (!name.ok) return send(res, 400, { error: name.error });
      const handle = parseZcashMeHandle(input.tipAddress);
      if (handle) {
        // "zcash.me/name": take the address the profile owner published there, never a typed one.
        const r = await resolveZcashMe(handle);
        if (r.error) return send(res, r.status, { error: r.error });
        p.tipAddress = r.address;
        p.tipProfile = r.profile.username;
        p.tipProfileVerified = r.profile.addressVerified;
      } else {
        const tip = await cleanTipAddress(input.tipAddress);
        if (!tip.ok) return send(res, 400, { error: tip.error });
        p.tipAddress = tip.value;
      }
      p.displayName = name.value;
      // Protected pseudonyms: once a pseudonym is bound to a browser key, only posts signed with it may use the name.
      const nameKey = name.value.toLowerCase();
      const bound = db.pseudonymKey(nameKey);
      const sig = input.pseudonymKey;
      if (bound || sig) {
        if (bound && !sig) return send(res, 403, { error: 'This pseudonym is protected by its owner' });
        const v = verifyPseudonymSig(sig, { pseudonym: input.pseudonym, body: input.body, parentId: input.parentId ?? null, board: input.board ?? null });
        if (!v.ok) return send(res, 400, { error: v.error });
        const owner = bound || db.claimPseudonym(nameKey, v.publicKey);
        if (owner !== v.publicKey) return send(res, 403, { error: 'This pseudonym is protected by its owner' });
        p.pseudonymFp = v.fingerprint;
      }
    } else if (identity === 'zcashme') {
      const user = sessionUser(req, res);
      if (!user) return send(res, 401, { error: 'Sign in with ZcashMe to post as verified' });
      p.identityType = user.demo ? 'demo' : 'zcashme';
      p.displayName = user.name || user.username;
      p.username = user.username;
      p.picture = user.demo ? null : user.picture;
      p.authorAddress = user.address;
    } else {
      return send(res, 400, { error: 'identity must be anonymous, pseudonym or zcashme' });
    }
    const row = db.createPost(p);
    return send(res, 201, { post: publicPost(row) });
  }

  /** zcash.me name -> { address, profile } or { status, error }. The address must be a valid shielded one. */
  async function resolveZcashMe(name) {
    const r = await directory.lookup(name);
    if (!r.ok) {
      if (r.code === 'not_found') return { status: 400, error: 'zcash.me profile not found' };
      if (r.code === 'no_address') return { status: 400, error: 'This zcash.me profile has no address' };
      return { status: 503, error: 'zcash.me is unavailable, try again later' };
    }
    const tip = await cleanTipAddress(r.profile.address);
    if (!tip.ok) return { status: 400, error: 'The zcash.me address is not a shielded address' };
    return { address: tip.value, profile: r.profile };
  }

  // Preview for the compose form: GET /api/zcashme/<name> -> public profile facts.
  async function zcashMeLookup(req, res, raw) {
    const name = parseZcashMeHandle('zcash.me/' + raw);
    if (!name) return send(res, 400, { error: 'Invalid zcash.me name' });
    const rl = lookupLimiter.hit(clientIp(req));
    if (!rl.allowed) return send(res, 429, { error: `Too many lookups. Try again in ${rl.retryAfterSec}s.` }, { 'retry-after': String(rl.retryAfterSec) });
    const r = await resolveZcashMe(name);
    if (r.error) return send(res, r.status, { error: r.error });
    const { username, displayName, addressVerified, links } = r.profile;
    return send(res, 200, { profile: { username, displayName, addressVerified, links, address: r.address } });
  }

  // ---------- sealed answers
  function sealOwner(row, user) {
    return Boolean(user && row && (row.identity_type === 'zcashme' || row.identity_type === 'demo') &&
      row.username === user.username && row.author_address === user.address);
  }
  async function sealTarget(row) {
    // The board's address if configured (public verification with its viewing key), else the verified author's own.
    const addr = config.sealAddress || (row.identity_type === 'zcashme' ? row.author_address : '');
    if (!addr) return null;
    const info = await ZcashUtils.inspectAddress(addr);
    return info.valid && info.shielded ? { address: addr, network: info.network, kind: config.sealAddress ? 'board' : 'author' } : null;
  }

  // GET /api/rate -> ZEC price in KZT/USD (the reader's browser never calls a price API itself).
  async function getRate(req, res) {
    const r = await rates.get();
    if (!r) return send(res, 503, { error: 'Exchange rate unavailable' });
    return send(res, 200, { zecKzt: r.kzt, zecUsd: r.usd, source: r.source, at: r.at });
  }

  // GET /api/posts/:id/proof -> a self-contained JSON file anyone can check offline (npm run verify -- file.json).
  async function getProof(req, res, id) {
    const row = db.getPost(id);
    if (!row || row.hidden || !row.seal_txid) return send(res, 404, { error: 'Post not found' });
    const info = await ZcashUtils.inspectAddress(row.seal_address);
    const proof = {
      format: 'campus-board-seal-proof-v1',
      post: { id: row.id, createdAt: row.created_at, identity: row.identity_type, username: row.username || '', body: row.body },
      canonical: sealCanonical(row),
      sha256: row.seal_hash,
      memo: sealMemo(row.id, row.seal_hash),
      zcash: { txid: row.seal_txid, network: info.network, receivingAddress: row.seal_address, explorer: explorerTxUrl(info.network, row.seal_txid) },
      howToVerify: [
        'Recompute sha256(canonical) and compare it with "sha256" (npm run verify -- this-file.json).',
        'Check that "canonical" is built from "post" (same command).',
        'Open the transaction in a Zcash wallet that holds the viewing key of receivingAddress: its memo must equal "memo".',
      ],
      sealedAt: row.sealed_at,
    };
    return send(res, 200, proof, { 'content-disposition': `attachment; filename="campus-board-seal-${row.id}.json"` });
  }

  // GET /api/posts/:id/seal -> fingerprint, memo and where to send the seal transaction.
  async function getSeal(req, res, id) {
    const row = db.getPost(id);
    if (!row || row.hidden) return send(res, 404, { error: 'Post not found' });
    const hashNow = sealHash(row);
    const target = row.seal_address ? await (async () => { const i = await ZcashUtils.inspectAddress(row.seal_address); return { address: row.seal_address, network: i.network, kind: row.seal_address === config.sealAddress ? 'board' : 'author' }; })() : await sealTarget(row);
    return send(res, 200, {
      canonical: sealCanonical(row), hash: hashNow, memo: sealMemo(row.id, row.seal_hash || hashNow),
      amount: config.sealAmount, target,
      canSeal: !row.seal_txid && sealOwner(row, sessionUser(req, res)) && Boolean(target),
      seal: row.seal_txid ? {
        txid: row.seal_txid, hash: row.seal_hash, sealedAt: row.sealed_at, intact: row.seal_hash === hashNow,
        explorer: target ? explorerTxUrl(target.network, row.seal_txid) : null,
      } : null,
    });
  }

  // POST /api/posts/:id/seal {txid} -> only the author, only once.
  async function postSeal(req, res, id) {
    checkOrigin(req);
    const input = await readJson(req);
    const row = db.getPost(id);
    if (!row || row.hidden) return send(res, 404, { error: 'Post not found' });
    if (!sealOwner(row, sessionUser(req, res))) return send(res, 403, { error: 'Only the author can seal this post' });
    if (row.seal_txid) return send(res, 409, { error: 'This post is already sealed' });
    const txid = cleanTxid(input.txid);
    if (!txid) return send(res, 400, { error: 'Invalid transaction ID' });
    const target = await sealTarget(row);
    if (!target) return send(res, 400, { error: 'Sealing is not configured' });
    db.setSeal(txid, sealHash(row), target.address, Date.now(), id);
    return send(res, 200, { post: publicPost(db.getPost(id)) });
  }

  function listPosts(req, res, url) {
    const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 100);
    const boardParam = url.searchParams.get('board');
    const board = boardParam && BOARDS.includes(boardParam) ? boardParam : null; // unknown/empty = all boards
    const posts = db.listPosts({ before, limit, board })
      .map((row) => ({ ...publicPost(row), replies: db.listReplies(row.id).map(publicPost) }));
    return send(res, 200, { posts, boardCounts: db.boardCounts() });
  }

  async function reportPost(req, res, id) {
    checkOrigin(req);
    if (!db.getPost(id)) return send(res, 404, { error: 'Post not found' });
    const rl = reportLimiter.hit(clientIp(req));
    if (!rl.allowed) return send(res, 429, { error: 'Too many reports' });
    // One report per browser session: store an HMAC of the session id, not the id itself.
    const s = sessions.get(req, res, { create: true });
    const reporter = createHmac('sha256', config.secret).update(s.id).digest('base64url');
    const r = db.report(id, reporter, config.reportThreshold);
    return send(res, 200, r);
  }

  function adminDelete(req, res, id) {
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const ok = config.adminToken && token.length === config.adminToken.length &&
      timingSafeEqual(Buffer.from(token), Buffer.from(config.adminToken));
    if (!ok) return send(res, 401, { error: 'Admin token required' });
    return send(res, db.hidePost(id) ? 200 : 404, { hidden: true });
  }

  async function translatePost(req, res, id, url) {
    const post = db.getPost(id);
    if (!post || post.hidden) return send(res, 404, { error: 'Post not found' });
    const to = url.searchParams.get('to');
    if (!TRANSLATE_LANGS.includes(to)) return send(res, 400, { error: 'Unknown language' });
    const from = detectLang(post.body);
    if (!from || from === to) return send(res, 400, { error: 'Nothing to translate' });

    const cached = db.getTranslation(id, to);
    if (cached) return send(res, 200, { text: cached, from, to, provider: 'cache' });
    if (!translator.supports(from, to)) return send(res, 503, { error: 'Translation not available for this language', unavailable: true });
    const key = `${id}:${to}`;
    if ((translateFailed.get(key) || 0) > Date.now()) return send(res, 503, { error: 'Translation failed', unavailable: true });
    const rl = translateLimiter.hit(clientIp(req));
    if (!rl.allowed) return send(res, 429, { error: 'Too many translations, try later', unavailable: true });

    if (!translating.has(key)) {
      translating.set(key, translator.translate(post.body, from, to)
        .then((text) => { db.saveTranslation(id, to, text); return text; })
        .finally(() => translating.delete(key)));
    }
    try {
      const text = await translating.get(key);
      return send(res, 200, { text, from, to, provider: translator.name });
    } catch (e) {
      if (!e.provider) console.error(e);
      translateFailed.set(key, Date.now() + 10 * 60_000);
      return send(res, 502, { error: 'Translation failed', unavailable: true });
    }
  }

  function me(req, res) {
    const user = sessionUser(req, res);
    return send(res, 200, {
      user: user && { address: user.address, username: user.username, name: user.name, picture: user.picture, demo: !!user.demo },
      zcashmeEnabled: oidc.enabled,
      demoLogin: config.demoLogin,
      // Which language pairs the server can translate, so the page doesn't ask for impossible ones.
      translate: { provider: translator.enabled ? translator.name : 'off', kazakh: translator.supports('kk', 'ru') },
    });
  }

  // ---------- auth handlers
  async function login(req, res) {
    if (!oidc.enabled) return redirect(res, '/?error=' + encodeURIComponent('ZcashMe sign-in is not configured (ZCASHME_CLIENT_ID)'));
    const s = sessions.get(req, res, { create: true });
    const { url, state, verifier } = await oidc.start();
    s.data.oidc = { state, verifier, at: Date.now() };
    return redirect(res, url);
  }

  async function callback(req, res, url) {
    const s = sessions.get(req, res);
    const pending = s.data.oidc;
    delete s.data.oidc; // single use
    try {
      if (!pending || Date.now() - pending.at > 15 * 60_000) throw new Error('Sign-in expired, please try again');
      const claims = await oidc.finish({ query: Object.fromEntries(url.searchParams), expectedState: pending.state, verifier: pending.verifier });
      const info = await ZcashUtils.inspectAddress(claims.address);
      if (!info.valid || info.type !== 'unified') throw new Error('Provider returned an invalid Zcash address');
      s.data.user = { ...claims, picture: cleanPictureUrl(claims.picture) };
      return redirect(res, '/?signedin=1');
    } catch (e) {
      return redirect(res, '/?error=' + encodeURIComponent(e.message));
    }
  }

  function demoLogin(req, res) {
    if (!config.demoLogin) return send(res, 404, { error: 'Not found' });
    const s = sessions.get(req, res, { create: true });
    s.data.user = { address: demoAddress, username: 'demo_student', name: 'Demo Student', picture: null, demo: true };
    return redirect(res, '/?signedin=1');
  }

  function logout(req, res) {
    checkOrigin(req);
    sessions.destroy(req, res);
    return send(res, 200, { ok: true });
  }

  // ---------- static files
  async function serveStatic(req, res, pathname) {
    const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
    const full = normalize(join(PUBLIC_DIR, rel));
    if (!full.startsWith(PUBLIC_DIR + sep)) return send(res, 403, { error: 'Forbidden' });
    try {
      const data = await readFile(full);
      res.writeHead(200, { 'content-type': MIME[extname(full)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(data);
    } catch {
      send(res, 404, { error: 'Not found' });
    }
  }

  // ---------- router
  const SECURITY_HEADERS = {
    'content-security-policy': "default-src 'self'; script-src 'self'; img-src 'self' https: data:; style-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  };

  async function handle(req, res) {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    const url = new URL(req.url, config.baseUrl);
    const path = url.pathname;
    const m = path.match(/^\/api\/posts\/(\d+)(\/report)?$/);
    try {
      if (path === '/api/posts' && req.method === 'GET') return listPosts(req, res, url);
      if (path === '/api/posts' && req.method === 'POST') return await createPost(req, res);
      if (m && m[2] && req.method === 'POST') return await reportPost(req, res, Number(m[1]));
      const tm = path.match(/^\/api\/posts\/(\d+)\/translation$/);
      if (tm && req.method === 'GET') return await translatePost(req, res, Number(tm[1]), url);
      if (m && !m[2] && req.method === 'DELETE') return adminDelete(req, res, Number(m[1]));
      const sm = path.match(/^\/api\/posts\/(\d+)\/seal$/);
      if (sm && req.method === 'GET') return await getSeal(req, res, Number(sm[1]));
      if (sm && req.method === 'POST') return await postSeal(req, res, Number(sm[1]));
      const pm = path.match(/^\/api\/posts\/(\d+)\/proof$/);
      if (pm && req.method === 'GET') return await getProof(req, res, Number(pm[1]));
      if (path === '/api/rate' && req.method === 'GET') return await getRate(req, res);
      if (path === '/api/me' && req.method === 'GET') return me(req, res);
      const zm = path.match(/^\/api\/zcashme\/([^/]+)$/);
      if (zm && req.method === 'GET') return await zcashMeLookup(req, res, decodeURIComponent(zm[1]));
      if (path === '/auth/login' && req.method === 'GET') return await login(req, res);
      if (path === '/callback' && req.method === 'GET') return await callback(req, res, url);
      if (path === '/auth/demo' && req.method === 'GET') return demoLogin(req, res);
      if (path === '/auth/logout' && req.method === 'POST') return logout(req, res);
      if (req.method === 'GET' && !path.startsWith('/api/')) return await serveStatic(req, res, path);
      return send(res, 404, { error: 'Not found' });
    } catch (e) {
      if (!e.status) console.error(e);
      return send(res, e.status || 500, { error: e.status ? e.message : 'Internal error' });
    }
  }

  const server = createServer((req, res) => { handle(req, res); });
  return { server, db, close: () => new Promise((r) => server.close(() => { db.close(); r(); })) };
}

// ---------- entry point
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const config = loadConfig();
  const { server } = createApp(config);
  server.listen(config.port, () => {
    console.log(`Campus Board running at ${config.baseUrl}`);
    console.log(`ZcashMe sign-in: ${config.clientId ? 'enabled (client ' + config.clientId + ')' : 'disabled: set ZCASHME_CLIENT_ID'}`);
    if (config.demoLogin) console.log('DEMO_LOGIN=1: demo sign-in is ON (never use in production)');
  });
}
