// ZEC price in tenge (and USD) for "tip 1 000 ₸": fetched by the SERVER from CoinGecko's public
// simple-price API and cached, so readers' browsers never contact a price service.
// A KZT amount paid in ZEC is still a ZEC payment: the rate only sizes the QR code, there is no fiat settlement.

export function createRates({ url = 'https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=kzt,usd',
  fetchImpl = fetch, ttlMs = 10 * 60_000, timeoutMs = 6000, fallbackKzt = 0 } = {}) {
  let cached = null; // { kzt, usd, source, at }
  let inflight = null;

  async function fetchRate() {
    try {
      const res = await fetchImpl(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
      const j = await res.json();
      const kzt = Number(j?.zcash?.kzt); const usd = Number(j?.zcash?.usd);
      if (!res.ok || !(kzt > 0) || !Number.isFinite(kzt)) throw new Error('bad rate');
      cached = { kzt, usd: usd > 0 ? usd : null, source: 'coingecko', at: Date.now() };
    } catch {
      // Keep a stale live rate rather than a configured guess; use the fallback only when nothing else exists.
      if (!cached && fallbackKzt > 0) cached = { kzt: fallbackKzt, usd: null, source: 'fallback', at: Date.now() };
    }
    return cached;
  }

  /** Returns { kzt, usd, source: 'coingecko' | 'fallback', at } or null if no rate is available. */
  async function get() {
    if (cached && cached.source === 'coingecko' && Date.now() - cached.at < ttlMs) return cached;
    inflight ||= fetchRate().finally(() => { inflight = null; });
    return inflight;
  }

  return { get };
}

/** Tenge -> ZEC with 8 decimals (1 zatoshi), never below 1 zatoshi for a positive amount. */
export function kztToZec(kzt, rateKzt) {
  if (!(kzt > 0) || !(rateKzt > 0)) return null;
  const zat = Math.max(1, Math.round((kzt / rateKzt) * 1e8));
  return (zat / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
}
