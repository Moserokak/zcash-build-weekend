// In-memory sliding-window rate limiter.
// Keys are HMAC(secret, ip + day) so raw IP addresses are never stored, and keys rotate daily.
import { createHmac } from 'node:crypto';

export function createRateLimiter({ limit, windowMs, secret }) {
  const hits = new Map(); // key -> [timestamps]

  function keyFor(ip, now = Date.now()) {
    const day = Math.floor(now / 86_400_000);
    return createHmac('sha256', secret).update(`${ip}|${day}`).digest('base64url');
  }

  return {
    /** Returns {allowed, retryAfterSec}. Records the hit when allowed. */
    hit(ip, now = Date.now()) {
      const key = keyFor(ip, now);
      const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
      if (arr.length >= limit) {
        hits.set(key, arr);
        return { allowed: false, retryAfterSec: Math.ceil((windowMs - (now - arr[0])) / 1000) };
      }
      arr.push(now);
      hits.set(key, arr);
      if (hits.size > 10_000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}
