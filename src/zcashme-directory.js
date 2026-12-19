// Zcash.me public directory: turns "zcash.me/name" into that profile's Zcash address.
// Uses the public, key-less endpoint GET https://zcash.me/api/lookup/{username}
// (documented in github.com/zcashme/directory, docs/wallet-api.md).
//
// What it proves: tips go to the address the profile owner published on zcash.me
// ("address_verified" = the owner proved control of it there). It does NOT prove that
// the post's author is that person, so the UI says "tips go to zcash.me/name", never "author".

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

/** "zcash.me/yoshi", "https://zcash.me/yoshi", "@yoshi" -> "yoshi". Anything else -> null (e.g. a raw u1… address). */
export function parseZcashMeHandle(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?zcash\.me\/([^/?#\s]+)\/?$/i) || s.match(/^@([^\s/]+)$/);
  if (!m) return null;
  let name;
  try { name = decodeURIComponent(m[1]); } catch { return null; }
  return NAME.test(name) ? name : null;
}

export function createZcashMeDirectory({ baseUrl = 'https://zcash.me', fetchImpl = fetch, timeoutMs = 6000, cacheMs = 5 * 60_000 } = {}) {
  const cache = new Map(); // lower-case name -> { at, result }
  const base = baseUrl.replace(/\/+$/, '');

  /**
   * Returns { ok: true, profile: { username, displayName, address, addressVerified, links } }
   * or { ok: false, code: 'not_found' | 'no_address' | 'unavailable' }.
   */
  async function lookup(name) {
    const key = name.toLowerCase();
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < cacheMs) return hit.result;
    let result;
    try {
      const res = await fetchImpl(`${base}/api/lookup/${encodeURIComponent(name)}`, {
        headers: { accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs),
      });
      const j = await res.json().catch(() => ({}));
      if (res.status === 404) result = { ok: false, code: j.error === 'no_address' ? 'no_address' : 'not_found' };
      else if (!res.ok || typeof j.address !== 'string') result = { ok: false, code: 'unavailable' };
      else {
        result = {
          ok: true,
          profile: {
            username: typeof j.username === 'string' && NAME.test(j.username) ? j.username : name,
            displayName: typeof j.display_name === 'string' ? j.display_name.slice(0, 64) : null,
            address: j.address.trim(),
            addressVerified: j.address_verified === true,
            links: Array.isArray(j.links) ? j.links.slice(0, 5)
              .filter((l) => l && typeof l.url === 'string' && /^https:\/\//.test(l.url))
              .map((l) => ({ platform: String(l.platform || '').slice(0, 24), label: String(l.label || '').slice(0, 64), url: l.url.slice(0, 300) })) : [],
          },
        };
      }
    } catch {
      result = { ok: false, code: 'unavailable' };
    }
    if (result.code !== 'unavailable') cache.set(key, { at: Date.now(), result }); // don't cache outages
    return result;
  }

  return { lookup, profileUrl: (name) => `${base}/${encodeURIComponent(name)}` };
}
