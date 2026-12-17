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
  hidden         INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reports (
  post_id     INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  reporter    TEXT    NOT NULL,   -- HMAC of the reporter's session, never the IP
  created_at  INTEGER NOT NULL,
  PRIMARY KEY (post_id, reporter)
);
CREATE INDEX IF NOT EXISTS posts_visible ON posts (hidden, id DESC);
`;

export function openDb(path = ':memory:') {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);

  const q = {
    insert: db.prepare(`INSERT INTO posts
      (created_at, body, identity_type, display_name, username, picture, author_address, tip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
    list: db.prepare(`SELECT * FROM posts WHERE hidden = 0 AND id < ? ORDER BY id DESC LIMIT ?`),
    get: db.prepare(`SELECT * FROM posts WHERE id = ?`),
    addReport: db.prepare(`INSERT OR IGNORE INTO reports (post_id, reporter, created_at) VALUES (?, ?, ?)`),
    countReports: db.prepare(`SELECT COUNT(*) AS n FROM reports WHERE post_id = ?`),
    setReports: db.prepare(`UPDATE posts SET reports = ?, hidden = CASE WHEN ? >= ? THEN 1 ELSE hidden END WHERE id = ?`),
    hide: db.prepare(`UPDATE posts SET hidden = 1 WHERE id = ?`),
  };

  return {
    raw: db,
    createPost(p) {
      const r = q.insert.run(Date.now(), p.body, p.identityType, p.displayName ?? null, p.username ?? null,
        p.picture ?? null, p.authorAddress ?? null, p.tipAddress ?? null);
      return this.getPost(Number(r.lastInsertRowid));
    },
    getPost(id) { return q.get.get(id) ?? null; },
    listPosts({ before = Number.MAX_SAFE_INTEGER, limit = 50 } = {}) { return q.list.all(before, limit); },
    /** Returns {added, reports, hidden}. One report per reporter per post. */
    report(postId, reporter, threshold) {
      const added = q.addReport.run(postId, reporter, Date.now()).changes > 0;
      const n = q.countReports.get(postId).n;
      q.setReports.run(n, n, threshold, postId);
      const post = this.getPost(postId);
      return { added, reports: n, hidden: !!post?.hidden };
    },
    hidePost(id) { return q.hide.run(id).changes > 0; },
    close() { db.close(); },
  };
}
