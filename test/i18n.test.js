import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { cleanBody, cleanPseudonym, cleanTipAddress } from '../src/validate.js';

// Load public/i18n.js (a browser script) with a tiny fake window.
function loadI18n(languages = ['ru-RU']) {
  const store = new Map();
  const window = {};
  const ctx = {
    window,
    navigator: { languages },
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    document: { documentElement: {}, querySelectorAll: () => [] },
  };
  vm.runInNewContext(readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8'), ctx);
  return window.I18N;
}

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('every language has every key with the same {placeholders}', () => {
  const { DICT } = loadI18n();
  const en = Object.keys(DICT.en).sort();
  for (const lang of ['ru', 'kk']) {
    assert.deepEqual(Object.keys(DICT[lang]).sort(), en, `${lang} keys differ from en`);
    for (const k of en) assert.equal(placeholders(DICT[lang][k]), placeholders(DICT.en[k]), `${lang}:${k}`);
  }
});

test('language is detected from the browser and can be switched', () => {
  assert.equal(loadI18n(['kk-KZ', 'ru']).lang, 'kk');
  assert.equal(loadI18n(['ru-RU']).lang, 'ru');
  assert.equal(loadI18n(['de-DE']).lang, 'en');
  const I = loadI18n(['en-US']);
  I.setLang('ru');
  assert.equal(I.lang, 'ru');
  assert.equal(I.t('time.min', { n: 5 }), '5 мин назад');
  I.setLang('xx');
  assert.equal(I.lang, 'ru', 'unknown language ignored');
});

test('server validation errors are translated', async () => {
  const I = loadI18n(['ru-RU']);
  const errors = [
    cleanBody('').error,
    cleanBody('x'.repeat(1001)).error,
    cleanBody('a\u202Eb').error,
    cleanBody('a\n\n\n\n\nb').error,
    cleanPseudonym('a').error,
    cleanPseudonym('Admin').error,
    cleanPseudonym('<b>').error,
    (await cleanTipAddress('zs1notanaddress')).error,
    'Too many posts. Try again in 42s.',
    'Sign in with ZcashMe to post as verified',
    'Spam detected',
  ];
  for (const e of errors) {
    assert.ok(e, 'validator returned an error');
    assert.notEqual(I.serverError(e), e, `not translated: ${e}`);
  }
  assert.equal(I.serverError('Too many posts. Try again in 42s.'), 'Слишком много постов. Попробуйте через 42 с.');
  assert.equal(I.serverError('Something new'), 'Something new', 'unknown messages pass through');
});

test('post language is guessed locally for the Translate button', () => {
  const I = loadI18n(['ru-RU']);
  assert.equal(I.detectLang('Кітапханада Wi-Fi тағы істемейді'), 'kk');
  assert.equal(I.detectLang('Отдам бесплатно мини-холодильник'), 'ru');
  assert.equal(I.detectLang('Selling my Calculus I textbook, 5 000 ₸'), 'en');
  assert.equal(I.detectLang('😩 123'), null);
});
