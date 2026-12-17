// Minimal server-side sessions: random ID in an HttpOnly cookie, data kept in memory.
// Restarting the server logs everyone out (acceptable for a prototype; documented in README).
import { randomToken } from './oidc.js';

const COOKIE = 'cb_sid';
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;

export function createSessionStore({ secure = false } = {}) {
  const sessions = new Map(); // id -> {data, expires}

  function parseCookies(header = '') {
    const out = {};
    for (const part of header.split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
  }

  return {
    /** Returns {id, data}. Creates a session (and sets the cookie) only when create=true. */
    get(req, res, { create = false } = {}) {
      const id = parseCookies(req.headers.cookie)[COOKIE];
      const now = Date.now();
      const s = id && sessions.get(id);
      if (s && s.expires > now) return { id, data: s.data };
      if (s) sessions.delete(id);
      if (!create) return { id: null, data: {} };
      const newId = randomToken(32);
      const data = {};
      sessions.set(newId, { data, expires: now + MAX_AGE_MS });
      res.setHeader('set-cookie', `${COOKIE}=${newId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_MS / 1000}${secure ? '; Secure' : ''}`);
      return { id: newId, data };
    },
    destroy(req, res) {
      const id = parseCookies(req.headers.cookie)[COOKIE];
      if (id) sessions.delete(id);
      res.setHeader('set-cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`);
    },
  };
}
