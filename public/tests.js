(async () => {
  const Z = window.ZcashUtils;
  const results = [];
  async function t(name, fn) {
    try { await fn(); results.push([true, name]); }
    catch (e) { results.push([false, name + ': ' + e.message]); }
  }
  const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
  const throws = async (fn) => { try { await fn(); } catch { return; } throw new Error('expected an error'); };

  // A syntactically valid testnet sapling address with a correct bech32 checksum (random payload, for format tests only).
  const data = Array.from({ length: 69 }, (_, i) => (i * 7 + 3) % 32);
  const saplingTest = Z.bech32Encode('ztestsapling', data, 'bech32');
  const unifiedTest = Z.bech32Encode('utest', data.concat(data), 'bech32m');

  await t('zatToZec formatting', () => { eq(Z.zatToZec(100000000n), '1'); eq(Z.zatToZec(150000000n), '1.5'); eq(Z.zatToZec(1n), '0.00000001'); });
  await t('zecToZat parsing', () => { eq(Z.zecToZat('1.23').toString(), '123000000'); eq(Z.zecToZat('0.00000001').toString(), '1'); });
  await t('zecToZat rejects >8 decimals / negatives / exponent', async () => {
    await throws(() => Z.zecToZat('0.000000001')); await throws(() => Z.zecToZat('-1')); await throws(() => Z.zecToZat('1e3'));
  });
  await t('fiatToZat rounds up', () => { eq(Z.fiatToZat(1500, 300000).toString(), '500000'); eq(Z.fiatToZat(1, 3).toString(), '33333334'); });
  await t('memo round trip (UTF-8, Russian/Kazakh)', () => { const s = 'Заказ №42 · Қазақша ✓'; eq(Z.decodeMemo(Z.encodeMemo(s)), s); });
  await t('memo spec vector', () => eq(Z.encodeMemo('This is a simple memo.'), 'VGhpcyBpcyBhIHNpbXBsZSBtZW1vLg'));
  await t('memo > 512 bytes rejected', async () => throws(() => Z.encodeMemo('x'.repeat(513))));

  await t('bech32 checksum valid', async () => { const i = await Z.inspectAddress(saplingTest); eq([i.valid, i.type, i.network], [true, 'sapling', 'testnet']); });
  await t('bech32m unified valid', async () => { const i = await Z.inspectAddress(unifiedTest); eq([i.valid, i.type, i.shielded], [true, 'unified', true]); });
  await t('typo in address detected', async () => {
    const bad = saplingTest.slice(0, -3) + (saplingTest.slice(-3, -2) === 'q' ? 'p' : 'q') + saplingTest.slice(-2);
    eq((await Z.inspectAddress(bad)).valid, false);
  });
  await t('wrong checksum variant rejected', async () => eq((await Z.inspectAddress(Z.bech32Encode('utest', data, 'bech32'))).valid, false));
  await t('garbage rejected', async () => eq((await Z.inspectAddress('hello')).valid, false));

  await t('ZIP-321 spec example parses', () => {
    const p = Z.parsePaymentUri('zcash:ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez?amount=1&memo=VGhpcyBpcyBhIHNpbXBsZSBtZW1vLg&message=Thank%20you%20for%20your%20purchase');
    eq([p.length, p[0].amount, p[0].memo, p[0].message], [1, '1', 'This is a simple memo.', 'Thank you for your purchase']);
  });
  await t('build → parse round trip', () => {
    const uri = Z.buildPaymentUri({ address: saplingTest, amount: 12345678n, memo: 'Order #1', message: 'Спасибо!' });
    const p = Z.parsePaymentUri(uri)[0];
    eq([p.address, p.amount, p.memo, p.message], [saplingTest, '0.12345678', 'Order #1', 'Спасибо!']);
  });
  await t('multi-payment URI', () => {
    const uri = Z.buildPaymentUri([{ address: saplingTest, amount: '1' }, { address: unifiedTest, amount: '2.5', memo: 'hi' }]);
    const p = Z.parsePaymentUri(uri);
    eq([p.length, p[1].amount, p[1].memo], [2, '2.5', 'hi']);
  });
  await t('memo to transparent address rejected', async () => throws(() => Z.buildPaymentUri({ address: 'tmXXXX', amount: '1', memo: 'x' })));
  await t('duplicate param rejected', async () => throws(() => Z.parsePaymentUri('zcash:' + saplingTest + '?amount=1&amount=2')));
  await t('req- param rejected', async () => throws(() => Z.parsePaymentUri('zcash:' + saplingTest + '?req-foo=1')));

  await t('sha256 known vector', async () => eq(await Z.sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'));
  await t('commit-reveal verifies & detects change', async () => {
    const c = await Z.commit('rock');
    eq(await Z.verifyCommit('rock', c.salt, c.commitment), true);
    eq(await Z.verifyCommit('paper', c.salt, c.commitment), false);
  });

  const failed = results.filter((r) => !r[0]).length;
  document.getElementById('sum').innerHTML = failed
    ? `<b class="bad">${failed} of ${results.length} failed</b>` : `<b class="ok">All ${results.length} tests passed</b>`;
  document.getElementById('out').innerHTML = results.map(([ok, n]) => `<li class="${ok ? 'ok' : 'bad'}">${ok ? '✓' : '✗'} ${n}</li>`).join('');
  window.__results = { failed, total: results.length, results };
})();
