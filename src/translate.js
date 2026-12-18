// Server-side translation of public post text, so readers can see every post in their language.
// Only the post text and the two language codes are sent to the provider. The reader's browser never
// talks to the provider, so it doesn't learn who reads what. Results are cached in the database.
//
// Providers:
//   google   - Google Cloud Translation v2 (needs GOOGLE_TRANSLATE_API_KEY). Supports Kazakh.
//   mymemory - MyMemory free API, no key. English <-> Russian only in practice (no Kazakh).
//   off      - translation disabled.

export const TRANSLATE_LANGS = ['en', 'ru', 'kk'];

// Rough language guess from the letters (same rule as public/i18n.js).
export function detectLang(text) {
  const s = String(text || '');
  if (/[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/.test(s)) return 'kk';
  const cyr = (s.match(/[а-яёА-ЯЁ]/g) || []).length;
  const lat = (s.match(/[a-zA-Z]/g) || []).length;
  if (!cyr && !lat) return null;
  return cyr >= lat ? 'ru' : 'en';
}

/** Split text into pieces of at most maxBytes UTF-8 bytes, preferring sentence and word boundaries. */
export function splitForTranslation(text, maxBytes = 450) {
  const bytes = (s) => Buffer.byteLength(s, 'utf8');
  const parts = [];
  let cur = '';
  const push = (piece) => {
    if (!cur) cur = piece;
    else if (bytes(cur + ' ' + piece) <= maxBytes) cur += ' ' + piece;
    else { parts.push(cur); cur = piece; }
  };
  for (const sentence of text.split(/(?<=[.!?…\n])\s+/)) {
    if (bytes(sentence) <= maxBytes) { push(sentence); continue; }
    for (const word of sentence.split(/\s+/)) {
      if (bytes(word) <= maxBytes) { push(word); continue; }
      // A single huge "word": cut by characters.
      let chunk = '';
      for (const ch of word) {
        if (bytes(chunk + ch) > maxBytes) { push(chunk); chunk = ''; }
        chunk += ch;
      }
      if (chunk) push(chunk);
    }
  }
  if (cur) parts.push(cur);
  return parts;
}

const decodeEntities = (s) => s
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function providerError(message) { return Object.assign(new Error(message), { provider: true }); }

export function createTranslator({ provider, apiKey = '', mymemoryUrl = 'https://api.mymemory.translated.net/get',
  googleUrl = 'https://translation.googleapis.com/language/translate/v2', fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  const name = provider || (apiKey ? 'google' : 'mymemory');

  async function getJson(url, init) {
    const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw providerError(`Translation provider error (${res.status})`);
    return data;
  }

  async function google(text, from, to) {
    const data = await getJson(`${googleUrl}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: text, source: from, target: to, format: 'text' }),
    });
    const out = data?.data?.translations?.[0]?.translatedText;
    if (typeof out !== 'string' || !out) throw providerError('Translation provider returned nothing');
    return out;
  }

  async function mymemory(text, from, to) {
    const out = [];
    for (const piece of splitForTranslation(text)) {
      const u = new URL(mymemoryUrl);
      u.searchParams.set('q', piece);
      u.searchParams.set('langpair', `${from}|${to}`);
      const data = await getJson(u.toString());
      const t = data?.responseData?.translatedText;
      if (Number(data?.responseStatus) !== 200 || typeof t !== 'string' || !t || /MYMEMORY WARNING/i.test(t))
        throw providerError('Translation provider could not translate this');
      out.push(decodeEntities(t));
    }
    return out.join(' ');
  }

  return {
    name,
    enabled: name !== 'off' && !(name === 'google' && !apiKey),
    /** Languages this provider can translate between. */
    supports(from, to) {
      if (!TRANSLATE_LANGS.includes(from) || !TRANSLATE_LANGS.includes(to) || from === to) return false;
      if (name === 'google') return Boolean(apiKey);
      if (name === 'mymemory') return from !== 'kk' && to !== 'kk';
      return false;
    },
    async translate(text, from, to) {
      if (!this.supports(from, to)) throw providerError('Translation not available for this language');
      return name === 'google' ? google(text, from, to) : mymemory(text, from, to);
    },
  };
}
