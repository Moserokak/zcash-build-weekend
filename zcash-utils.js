/*
 * zcash-utils.js: small, dependency-free helpers for Zcash Build Weekend prototypes.
 * Classic script (works from file://). Exposes window.ZcashUtils.
 *
 *  - Address detection + checksum validation (bech32 / bech32m / base58check)
 *  - ZIP-321 payment URI build & parse (https://zips.z.cash/zip-0321)
 *  - Memo encoding (base64url, max 512 bytes)
 *  - KZT/USD -> ZEC conversion helpers (zatoshi precision)
 *  - SHA-256 file/text hashing and commit-reveal helpers
 */
(function (global) {
  'use strict';

  const ZATOSHI_PER_ZEC = 100000000n;
  const MAX_MEMO_BYTES = 512;

  // ---------------------------------------------------------------- bech32(m)
  const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
  const BECH32_CONST = 1;
  const BECH32M_CONST = 0x2bc830a3;

  function polymod(values) {
    const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
    let chk = 1;
    for (const v of values) {
      const b = chk >>> 25;
      chk = ((chk & 0x1ffffff) << 5) ^ v;
      for (let i = 0; i < 5; i++) if ((b >>> i) & 1) chk ^= G[i];
    }
    return chk >>> 0;
  }

  function hrpExpand(hrp) {
    const out = [];
    for (const c of hrp) out.push(c.charCodeAt(0) >> 5);
    out.push(0);
    for (const c of hrp) out.push(c.charCodeAt(0) & 31);
    return out;
  }

  /** Returns {hrp, data, variant: 'bech32'|'bech32m'} or null. No length limit (Unified addresses are long). */
  function bech32Decode(str) {
    if (str !== str.toLowerCase() && str !== str.toUpperCase()) return null;
    str = str.toLowerCase();
    const pos = str.lastIndexOf('1');
    if (pos < 1 || pos + 7 > str.length) return null;
    const hrp = str.slice(0, pos);
    const data = [];
    for (const c of str.slice(pos + 1)) {
      const d = CHARSET.indexOf(c);
      if (d === -1) return null;
      data.push(d);
    }
    const pm = polymod(hrpExpand(hrp).concat(data));
    const variant = pm === BECH32_CONST ? 'bech32' : pm === BECH32M_CONST ? 'bech32m' : null;
    if (!variant) return null;
    return { hrp, data: data.slice(0, -6), variant };
  }

  function bech32Encode(hrp, data, variant) {
    const c = variant === 'bech32m' ? BECH32M_CONST : BECH32_CONST;
    const pm = polymod(hrpExpand(hrp).concat(data, [0, 0, 0, 0, 0, 0])) ^ c;
    const checksum = [];
    for (let i = 0; i < 6; i++) checksum.push((pm >>> (5 * (5 - i))) & 31);
    return hrp + '1' + data.concat(checksum).map((d) => CHARSET[d]).join('');
  }

  // ---------------------------------------------------------------- base58check
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

  function base58Decode(str) {
    let n = 0n;
    for (const c of str) {
      const d = B58.indexOf(c);
      if (d === -1) return null;
      n = n * 58n + BigInt(d);
    }
    const bytes = [];
    while (n > 0n) { bytes.unshift(Number(n & 0xffn)); n >>= 8n; }
    for (const c of str) { if (c === '1') bytes.unshift(0); else break; }
    return new Uint8Array(bytes);
  }

  async function sha256Bytes(bytes) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  }

  async function base58CheckValid(str) {
    const raw = base58Decode(str);
    if (!raw || raw.length < 5) return false;
    const payload = raw.slice(0, -4);
    const h = await sha256Bytes(await sha256Bytes(payload));
    return raw.slice(-4).every((b, i) => b === h[i]);
  }

  // ---------------------------------------------------------------- addresses
  // Prefixes per the Zcash protocol spec / ZIP-316 / ZIP-320.
  const BECH_TYPES = {
    zs: { type: 'sapling', network: 'mainnet', shielded: true, variant: 'bech32' },
    ztestsapling: { type: 'sapling', network: 'testnet', shielded: true, variant: 'bech32' },
    u: { type: 'unified', network: 'mainnet', shielded: true, variant: 'bech32m' },
    utest: { type: 'unified', network: 'testnet', shielded: true, variant: 'bech32m' },
    tex: { type: 'tex', network: 'mainnet', shielded: false, variant: 'bech32m' },
    textest: { type: 'tex', network: 'testnet', shielded: false, variant: 'bech32m' },
  };
  // Transparent base58check version prefixes (2 bytes).
  const T_PREFIXES = {
    '1cb8': { type: 'transparent-p2pkh', network: 'mainnet' }, // t1
    '1cbd': { type: 'transparent-p2sh', network: 'mainnet' },  // t3
    '1d25': { type: 'transparent-p2pkh', network: 'testnet' }, // tm
    '1cba': { type: 'transparent-p2sh', network: 'testnet' },  // t2
  };

  /**
   * Validate an address (async because base58check uses WebCrypto).
   * Returns {valid, type, network, shielded, reason}.
   * Note: validates encoding + checksum only, not that the key is on-curve.
   */
  async function inspectAddress(addr) {
    addr = (addr || '').trim();
    if (!addr) return { valid: false, reason: 'empty' };
    if (/^t[1-9A-HJ-NP-Za-km-z]{33,35}$/.test(addr)) {
      const raw = base58Decode(addr);
      if (!raw || raw.length !== 26) return { valid: false, reason: 'bad transparent length' };
      const pfx = [...raw.slice(0, 2)].map((b) => b.toString(16).padStart(2, '0')).join('');
      const info = T_PREFIXES[pfx];
      if (!info) return { valid: false, reason: 'unknown transparent prefix' };
      if (!(await base58CheckValid(addr))) return { valid: false, reason: 'bad checksum' };
      return { valid: true, shielded: false, ...info };
    }
    const dec = bech32Decode(addr);
    if (!dec) return { valid: false, reason: 'bad encoding or checksum' };
    const info = BECH_TYPES[dec.hrp];
    if (!info) return { valid: false, reason: 'unknown prefix "' + dec.hrp + '"' };
    if (info.variant !== dec.variant) return { valid: false, reason: 'wrong checksum variant' };
    return { valid: true, type: info.type, network: info.network, shielded: info.shielded };
  }

  // ---------------------------------------------------------------- amounts
  /** Parse a decimal ZEC string into BigInt zatoshi. Throws on invalid input. */
  function zecToZat(str) {
    str = String(str).trim();
    const m = /^(\d+)(?:\.(\d{1,8}))?$/.exec(str);
    if (!m) throw new Error('Invalid ZEC amount: "' + str + '" (max 8 decimals, no sign/exponent)');
    const zat = BigInt(m[1]) * ZATOSHI_PER_ZEC + BigInt((m[2] || '').padEnd(8, '0'));
    if (zat > 21000000n * ZATOSHI_PER_ZEC) throw new Error('Amount exceeds 21,000,000 ZEC');
    return zat;
  }

  /** Format BigInt zatoshi as a ZIP-321 amount string (no trailing zeros). */
  function zatToZec(zat) {
    zat = BigInt(zat);
    const whole = zat / ZATOSHI_PER_ZEC;
    const frac = (zat % ZATOSHI_PER_ZEC).toString().padStart(8, '0').replace(/0+$/, '');
    return frac ? whole + '.' + frac : whole.toString();
  }

  /** Convert a fiat amount to zatoshi given the ZEC price in that fiat. Rounds up (merchant never undercharged). */
  function fiatToZat(fiatAmount, zecPriceInFiat) {
    if (!(fiatAmount > 0) || !(zecPriceInFiat > 0)) throw new Error('Amount and price must be positive');
    return BigInt(Math.ceil((fiatAmount / zecPriceInFiat) * 1e8 - 1e-6));
  }

  // ---------------------------------------------------------------- memos
  function bytesToBase64Url(bytes) {
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    if (!/^[A-Za-z0-9_-]*$/.test(str)) throw new Error('memo is not base64url');
    const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  }

  function encodeMemo(text) {
    const bytes = new TextEncoder().encode(text);
    if (bytes.length > MAX_MEMO_BYTES) throw new Error('Memo is ' + bytes.length + ' bytes; max is 512');
    return bytesToBase64Url(bytes);
  }

  function decodeMemo(b64url) {
    return new TextDecoder().decode(base64UrlToBytes(b64url));
  }

  // ---------------------------------------------------------------- ZIP-321
  // qchar-safe percent encoding for message/label.
  function pctEncode(s) {
    return encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  }

  /**
   * Build a ZIP-321 URI.
   * payments: [{address, amount (ZEC string or BigInt zat), memo?, message?, label?}]
   * Memos are only allowed for shielded addresses (caller should check with inspectAddress).
   */
  function buildPaymentUri(payments) {
    if (!Array.isArray(payments)) payments = [payments];
    if (!payments.length) throw new Error('No payments');
    const params = [];
    let path = '';
    payments.forEach((p, i) => {
      if (!p.address) throw new Error('Payment ' + i + ': address required');
      const sfx = payments.length === 1 ? '' : '.' + i;
      if (payments.length === 1) path = p.address;
      else params.push('address' + sfx + '=' + p.address);
      if (p.amount !== undefined && p.amount !== '') {
        const zat = typeof p.amount === 'bigint' ? p.amount : zecToZat(p.amount);
        params.push('amount' + sfx + '=' + zatToZec(zat));
      }
      if (p.memo) {
        if (/^(t1|t3|tm|t2|tex)/.test(p.address)) throw new Error('Memos are not allowed for transparent addresses');
        params.push('memo' + sfx + '=' + encodeMemo(p.memo));
      }
      if (p.label) params.push('label' + sfx + '=' + pctEncode(p.label));
      if (p.message) params.push('message' + sfx + '=' + pctEncode(p.message));
    });
    return 'zcash:' + path + (params.length ? '?' + params.join('&') : '');
  }

  /** Parse a ZIP-321 URI into [{address, amount, amountZat, memo, label, message}]. Throws on invalid URIs. */
  function parsePaymentUri(uri) {
    const m = /^zcash:([^?]*)(?:\?(.*))?$/i.exec(uri.trim());
    if (!m) throw new Error('Not a zcash: URI');
    const byIdx = new Map();
    const get = (i) => { if (!byIdx.has(i)) byIdx.set(i, {}); return byIdx.get(i); };
    if (m[1]) get(0).address = m[1];
    for (const part of (m[2] || '').split('&').filter(Boolean)) {
      const eq = part.indexOf('=');
      if (eq < 1) throw new Error('Malformed parameter: ' + part);
      const key = part.slice(0, eq);
      const val = part.slice(eq + 1);
      const km = /^([a-z][a-z0-9+-]*)(?:\.([1-9]\d{0,3}|0))?$/i.exec(key);
      if (!km) throw new Error('Malformed key: ' + key);
      const name = km[1].toLowerCase();
      const idx = km[2] === undefined ? 0 : Number(km[2]);
      const p = get(idx);
      if (name in p) throw new Error('Duplicate parameter: ' + key);
      if (name === 'address') { if (idx === 0 && m[1]) throw new Error('Duplicate address'); p.address = val; }
      else if (name === 'amount') { p.amountZat = zecToZat(val); p.amount = zatToZec(p.amountZat); }
      else if (name === 'memo') p.memo = decodeMemo(val);
      else if (name === 'label' || name === 'message') p[name] = decodeURIComponent(val);
      else if (name.startsWith('req-')) throw new Error('Unsupported required parameter: ' + name);
      else p[name] = val; // unknown optional params are kept
    }
    const out = [...byIdx.entries()].sort((a, b) => a[0] - b[0]).map(([, p]) => p);
    out.forEach((p, i) => { if (!p.address) throw new Error('Payment ' + i + ' has no address'); });
    return out;
  }

  // ---------------------------------------------------------------- hashing & commit-reveal
  function toHex(bytes) {
    return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function sha256Hex(input) {
    let bytes;
    if (typeof input === 'string') bytes = new TextEncoder().encode(input);
    else if (input instanceof Blob) bytes = new Uint8Array(await input.arrayBuffer());
    else bytes = input;
    return toHex(await sha256Bytes(bytes));
  }

  function randomSalt(bytes = 16) {
    return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
  }

  /** Commitment = SHA-256("<salt>:<value>"). Keep salt secret until reveal. */
  async function commit(value, salt = randomSalt()) {
    return { value, salt, commitment: await sha256Hex(salt + ':' + value) };
  }

  async function verifyCommit(value, salt, commitment) {
    return (await sha256Hex(salt + ':' + value)) === commitment.toLowerCase();
  }

  /** Short memo format for on-chain records, e.g. "BW1|doc|<sha256>" (fits easily in 512 bytes). */
  function recordMemo(kind, hex, extra = '') {
    return ['BW1', kind, hex, extra].filter(Boolean).join('|');
  }

  // ---------------------------------------------------------------- prices
  /** Fetch ZEC price in USD and KZT. Uses public APIs; returns {usd, kzt, source, at}. */
  async function fetchZecPrice() {
    const [cg, fx] = await Promise.all([
      fetch('https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=usd').then((r) => r.json()),
      fetch('https://open.er-api.com/v6/latest/USD').then((r) => r.json()),
    ]);
    const usd = cg && cg.zcash && cg.zcash.usd;
    const kztPerUsd = fx && fx.rates && fx.rates.KZT;
    if (!usd || !kztPerUsd) throw new Error('Price API returned no data');
    return { usd, kzt: usd * kztPerUsd, source: 'CoinGecko + open.er-api.com', at: new Date().toISOString() };
  }

  global.ZcashUtils = {
    inspectAddress, bech32Decode, bech32Encode, base58Decode,
    zecToZat, zatToZec, fiatToZat,
    encodeMemo, decodeMemo, MAX_MEMO_BYTES,
    buildPaymentUri, parsePaymentUri,
    sha256Hex, randomSalt, commit, verifyCommit, recordMemo,
    fetchZecPrice,
  };
})(typeof window !== 'undefined' ? window : globalThis);
