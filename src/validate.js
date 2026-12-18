// Input validation shared by the API. Returns {ok, value} or {ok:false, error}.
import '../public/zcash-utils.js'; // defines globalThis.ZcashUtils
const Z = globalThis.ZcashUtils;

export const LIMITS = { bodyMin: 1, bodyMax: 1000, nameMin: 2, nameMax: 32 };

// Control characters (except newline/tab) and bidi overrides are rejected (spoofing).
const BAD_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/;

export function cleanBody(body) {
  if (typeof body !== 'string') return { ok: false, error: 'Post text is required' };
  const v = body.replace(/\r\n/g, '\n').trim();
  if (v.length < LIMITS.bodyMin) return { ok: false, error: 'Post text is required' };
  if (v.length > LIMITS.bodyMax) return { ok: false, error: `Post is too long (max ${LIMITS.bodyMax} characters)` };
  if (BAD_CHARS.test(v)) return { ok: false, error: 'Post contains unsupported characters' };
  if (/\n{4,}/.test(v)) return { ok: false, error: 'Too many empty lines' };
  return { ok: true, value: v };
}

export function cleanPseudonym(name) {
  if (typeof name !== 'string') return { ok: false, error: 'Pseudonym is required' };
  const v = name.trim().replace(/\s+/g, ' ');
  if (v.length < LIMITS.nameMin || v.length > LIMITS.nameMax)
    return { ok: false, error: `Pseudonym must be ${LIMITS.nameMin}-${LIMITS.nameMax} characters` };
  if (BAD_CHARS.test(v) || /[\n<>]/.test(v)) return { ok: false, error: 'Pseudonym contains unsupported characters' };
  // Pseudonyms must not imitate the verified badge.
  if (/verified|zcashme|✓|✔|☑|admin|moderator/i.test(v)) return { ok: false, error: 'This pseudonym is reserved' };
  return { ok: true, value: v };
}

/** Board (section) of the noticeboard. Keep in sync with BOARDS in public/app.js. */
export const BOARDS = ['campus', 'study', 'dorms', 'market', 'clubs'];
export function cleanBoard(board) {
  if (board === undefined || board === null || board === '') return { ok: true, value: 'campus' };
  if (!BOARDS.includes(board)) return { ok: false, error: 'Unknown board' };
  return { ok: true, value: board };
}

/** Optional tip address for pseudonymous posts: must be a valid *shielded* address. */
export async function cleanTipAddress(addr) {
  if (addr === undefined || addr === null || addr === '') return { ok: true, value: null };
  if (typeof addr !== 'string' || addr.length > 600) return { ok: false, error: 'Invalid tip address' };
  const info = await Z.inspectAddress(addr.trim());
  if (!info.valid) return { ok: false, error: 'Invalid tip address: ' + info.reason };
  if (!info.shielded) return { ok: false, error: 'Tip address must be shielded (u1… or zs1…)' };
  return { ok: true, value: addr.trim(), info };
}

/** Accept only https image URLs from the identity provider. */
export function cleanPictureUrl(url) {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && url.length <= 500 ? u.toString() : null;
  } catch { return null; }
}

export { Z as ZcashUtils };
