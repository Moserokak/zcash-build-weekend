// SQLite storage using Node's built-in node:sqlite (no npm dependencies).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS posts (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at     INTEGER NOT NULL,
  body           TEXT    NOT NULL,
  -- anonymous | pseudonym | zcashme | demo
  identity_type  TEXT    NOT NULL CHECK (identity_type IN ('anonymous','pseudonym','zcashme','demo')),
  display_name   TEXT,            -- pseudonym, or ZcashMe display name
  username       TEXT,            -- ZcashMe username (verified only)
  picture        TEXT,            -- ZcashMe picture URL (verified only)
  author_address TEXT,            -- verified unified address (from ZcashMe), used for tips
  tip_address    TEXT,            -- self-declared shielded address (pseudonym only, NOT verified)
  reports        INTEGER NOT NULL DEFAULT 0,
  hidden         INTEGER NOT NULL DEFAULT 0,
  parent_id      INTEGER REFERENCES posts(id) ON DELETE CASCADE  -- set for replies (one level deep)
);
CREATE TABLE IF NOT EXISTS reports (
  post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reporter    TEXT    NOT NULL,   -- HMAC of the reporter's session, never the IP
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (post_id, reporter)
);
CREATE INDEX IF NOT EXISTS posts_visible ON posts (hidden, id DESC);
CREATE TABLE IF NOT EXISTS translations (  -- cache of machine translations of public post text
  post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  lang        TEXT    NOT NULL,
  text        TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (post_id, lang)
);
`;
// Runs after the upgrade below, so parent_id exists in new and old databases alike.
const INDEXES = `CREATE INDEX IF NOT EXISTS posts_replies ON posts (parent_id, id);`;

export const MAX_REPLIES = 200; // per post

export function openDb(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  // Upgrade databases created before replies existed.
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'parent_id'))
    db.exec('ALTER TABLE posts ADD COLUMN parent_id INTEGER REFERENCES posts(id) ON DELETE CASCADE');
  // Upgrade databases created before boards existed: old posts go to the general "campus" board.
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'board'))
    db.exec("ALTER TABLE posts ADD COLUMN board TEXT NOT NULL DEFAULT 'campus'");
  // Upgrade databases created before verified-only threads existed: old threads stay open to everyone.
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'verified_only'))
    db.exec('ALTER TABLE posts ADD COLUMN verified_only INTEGER NOT NULL DEFAULT 0');
  // zcash.me profile whose published address receives tips (pseudonym posts), and whether zcash.me marks it verified.
  // Sealed answers: txid of the author's Zcash transaction whose memo carries the post fingerprint.
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'seal_txid')) {
    db.exec('ALTER TABLE posts ADD COLUMN seal_txid TEXT');
    db.exec('ALTER TABLE posts ADD COLUMN seal_hash TEXT');
    db.exec('ALTER TABLE posts ADD COLUMN seal_address TEXT');
    db.exec('ALTER TABLE posts ADD COLUMN sealed_at INTEGER');
  }
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'tip_profile')) {
    db.exec('ALTER TABLE posts ADD COLUMN tip_profile TEXT');
    db.exec('ALTER TABLE posts ADD COLUMN tip_profile_verified INTEGER NOT NULL DEFAULT 0');
  }
  // Protected pseudonyms: the public key a pseudonym is bound to, and the key fingerprint each post was signed with.
  db.exec(`CREATE TABLE IF NOT EXISTS pseudonym_keys (
    name_key   TEXT PRIMARY KEY,   -- pseudonym, lower-cased
    public_key TEXT NOT NULL,      -- base64url Ed25519 public key made in the author's browser
    created_at INTEGER NOT NULL
  )`);
  if (!db.prepare('PRAGMA table_info(posts)').all().some((c) => c.name === 'pseudonym_fp'))
    db.exec('ALTER TABLE posts ADD COLUMN pseudonym_fp TEXT');
  db.exec(INDEXES);

  const q = {
    insert: db.prepare(`INSERT INTO posts
      (created_at, body, identity_type, display_name, username, picture, author_address, tip_address, parent_id, board, verified_only, tip_profile, tip_profile_verified, pseudonym_fp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    getPk: db.prepare(`SELECT public_key FROM pseudonym_keys WHERE name_key = ?`),
    claimPk: db.prepare(`INSERT OR IGNORE INTO pseudonym_keys (name_key, public_key, created_at) VALUES (?, ?, ?)`),
    // board = NULL means "all boards"
    list: db.prepare(`SELECT * FROM posts WHERE hidden = 0 AND parent_id IS NULL AND id < :before
      AND (:board IS NULL OR board = :board) ORDER BY id DESC LIMIT :limit`),
    boardCounts: db.prepare(`SELECT board, COUNT(*) AS n FROM posts WHERE hidden = 0 AND parent_id IS NULL GROUP BY board`),
    replies: db.prepare(`SELECT * FROM posts WHERE hidden = 0 AND parent_id = ? ORDER BY id ASC LIMIT ?`),
    countReplies: db.prepare(`SELECT COUNT(*) AS n FROM posts WHERE parent_id = ?`),
    get: db.prepare(`SELECT * FROM posts WHERE id = ?`),
    addReport: db.prepare(`INSERT OR IGNORE INTO reports (post_id, reporter, created_at) VALUES (?, ?, ?)`),
    countReports: db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE post_id = ?`),
    setReports: db.prepare(`UPDATE posts SET reports = ?, hidden = CASE WHEN ? >= ? THEN 1 ELSE hidden END WHERE id = ?`),
    hide: db.prepare(`UPDATE posts SET hidden = 1 WHERE id = ?`),
    setSeal: db.prepare(`UPDATE posts SET seal_txid = ?, seal_hash = ?, seal_address = ?, sealed_at = ? WHERE id = ? AND seal_txid IS NULL`),
    getTr: db.prepare(`SELECT text FROM translations WHERE post_id = ? AND lang = ?`),
    putTr: db.prepare(`INSERT OR REPLACE INTO translations (post_id, lang, text, created_at) VALUES (?, ?, ?, ?)`),
  };

  return {
    raw: db,
    setSeal(txid, hash, address, at, id) { return q.setSeal.run(txid, hash, address, at, id).changes === 1; },
    createPost(p) {
      // createdAt is only passed by the demo seed script; the API always uses "now".
      const r = q.insert.run(p.createdAt ?? Date.now(), p.body, p.identityType, p.displayName ?? null, p.username ?? null,
        p.picture ?? null, p.authorAddress ?? null, p.tipAddress ?? null, p.parentId ?? null, p.board ?? 'campus', p.verifiedOnly ? 1 : 0,
        p.tipProfile ?? null, p.tipProfileVerified ? 1 : 0, p.pseudonymFp ?? null);
      return this.getPost(Number(r.lastInsertRowid));
    },
    getPost(id) { return q.get.get(id) ?? null; },
    pseudonymKey(nameKey) { return q.getPk.get(nameKey)?.public_key ?? null; },
    /** Binds a pseudonym to a key unless it is already bound; returns the key it is bound to now. */
    claimPseudonym(nameKey, publicKey) { q.claimPk.run(nameKey, publicKey, Date.now()); return this.pseudonymKey(nameKey); },
    listPosts({ before = Number.MAX_SAFE_INTEGER, limit = 50, board = null } = {}) { return q.list.all({ before, limit, board }); },
    /** Number of visible posts per board, e.g. {study: 3, market: 1}. */
    boardCounts() { return Object.fromEntries(q.boardCounts.all().map((r) => [r.board, r.n])); },
    /** Visible replies of a post, oldest first. */
    listReplies(postId, limit = MAX_REPLIES) { return q.replies.all(postId, limit); },
    /** All replies ever added, hidden ones too (used for the per-post cap). */
    countReplies(postId) { return q.countReplies.get(postId).n; },
    /** Returns {added, reports, hidden}. One report per reporter per post. */
    report(postId, reporter, threshold) {
      const added = q.addReport.run(postId, reporter, Date.now()).changes > 0;
      const n = q.countReports.get(postId).n;
      q.setReports.run(n, n, threshold, postId);
      const post = this.getPost(postId);
      return { added, reports: n, hidden: !!post?.hidden };
    },
    hidePost(id) { return q.hide.run(id).changes > 0; },
    getTranslation(postId, lang) { return q.getTr.get(postId, lang)?.text ?? null; },
    saveTranslation(postId, lang, text) { q.putTr.run(postId, lang, text, Date.now()); },
    close() { db.close(); },
  };
}
