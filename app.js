/* UI wiring for the starter. All Zcash logic lives in zcash-utils.js. */
(function () {
  'use strict';
  const Z = window.ZcashUtils;
  const $ = (id) => document.getElementById(id);

  // ---------- tabs
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.tab, .panel').forEach((el) => el.classList.remove('active'));
    t.classList.add('active');
    $(t.dataset.tab).classList.add('active');
  }));

  function renderQr(el, text) {
    el.innerHTML = '';
    if (typeof window.qrcode !== 'function') { el.textContent = '(QR library failed to load: check internet)'; return; }
    const qr = window.qrcode(0, 'M'); // auto size
    qr.addData(text, 'Byte');
    qr.make();
    el.innerHTML = qr.createImgTag(6, 8, 'Zcash payment QR');
  }

  function download(name, obj) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    a.download = name;
    a.click();
  }

  // ---------- payment link
  async function showAddrInfo() {
    const v = $('pay-addr').value.trim();
    if (!v) { $('pay-addr-info').textContent = ''; return null; }
    const info = await Z.inspectAddress(v);
    $('pay-addr-info').innerHTML = info.valid
      ? `<span class="ok">✓ ${info.type} · ${info.network}${info.shielded ? ' · shielded' : ' · transparent (no memo, not private)'}</span>`
      : `<span class="bad">✗ ${info.reason}</span>`;
    return info;
  }
  $('pay-addr').addEventListener('input', showAddrInfo);

  $('pay-memo').addEventListener('input', () => {
    const n = new TextEncoder().encode($('pay-memo').value).length;
    $('memo-count').textContent = n ? `${n} / ${Z.MAX_MEMO_BYTES} bytes` : '';
  });

  $('price-fetch').addEventListener('click', async () => {
    $('price-info').textContent = 'Loading…';
    try {
      const p = await Z.fetchZecPrice();
      $('price-kzt').value = p.kzt.toFixed(2);
      $('price-usd').value = p.usd.toFixed(2);
      $('price-info').textContent = `${p.source}, ${new Date(p.at).toLocaleTimeString()}`;
    } catch (e) {
      $('price-info').textContent = 'Could not fetch (' + e.message + '). Enter prices manually.';
    }
  });

  $('pay-build').addEventListener('click', async () => {
    $('pay-error').textContent = '';
    try {
      const info = await showAddrInfo();
      if (!info || !info.valid) throw new Error('Enter a valid Zcash address');
      const amount = parseFloat($('pay-amount').value);
      const cur = $('pay-cur').value;
      let zat;
      if (cur === 'ZEC') zat = Z.zecToZat($('pay-amount').value);
      else {
        const price = parseFloat($(cur === 'KZT' ? 'price-kzt' : 'price-usd').value);
        if (!(price > 0)) throw new Error('Set the ZEC price in ' + cur + ' (or click "Fetch live price")');
        zat = Z.fiatToZat(amount, price);
      }
      const memo = $('pay-memo').value;
      if (memo && !info.shielded) throw new Error('Memos require a shielded address');
      const uri = Z.buildPaymentUri({ address: $('pay-addr').value.trim(), amount: zat, memo, message: $('pay-msg').value });
      Z.parsePaymentUri(uri); // self-check round trip
      $('pay-zec').textContent = `${Z.zatToZec(zat)} ${info.network === 'testnet' ? 'TAZ' : 'ZEC'}` + (cur !== 'ZEC' ? ` ≈ ${amount} ${cur}` : '');
      $('pay-uri').value = uri;
      $('pay-open').href = uri;
      renderQr($('pay-qr'), uri);
    } catch (e) {
      $('pay-error').textContent = e.message;
    }
  });

  $('pay-copy').addEventListener('click', () => navigator.clipboard.writeText($('pay-uri').value));

  $('parse-btn').addEventListener('click', async () => {
    try {
      const pays = Z.parsePaymentUri($('parse-in').value);
      for (const p of pays) {
        p.addressCheck = await Z.inspectAddress(p.address);
        if (p.amountZat !== undefined) p.amountZat = p.amountZat.toString();
      }
      $('parse-out').textContent = JSON.stringify(pays, null, 2);
    } catch (e) {
      $('parse-out').textContent = 'Invalid: ' + e.message;
    }
  });

  // ---------- timestamp
  let docHash = null;
  $('doc-file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    docHash = await Z.sha256Hex(f);
    $('doc-hash').textContent = 'SHA-256: ' + docHash;
  });

  $('doc-build').addEventListener('click', async () => {
    $('doc-error').textContent = '';
    try {
      if (!docHash) throw new Error('Choose a file first');
      const info = await Z.inspectAddress($('doc-addr').value);
      if (!info.valid || !info.shielded) throw new Error('Enter a valid shielded address (memos need one)');
      const uri = Z.buildPaymentUri({ address: $('doc-addr').value.trim(), amount: '0.0001', memo: Z.recordMemo('doc', docHash) });
      $('doc-uri').value = uri;
      renderQr($('doc-qr'), uri);
    } catch (e) {
      $('doc-error').textContent = e.message;
    }
  });

  $('doc-receipt').addEventListener('click', () => {
    if (!docHash) return;
    download('receipt.json', {
      version: 'BW1',
      sha256: docHash,
      memo: Z.recordMemo('doc', docHash),
      txid: $('doc-txid').value.trim() || null,
      createdAt: new Date().toISOString(),
      note: 'Block time of txid = proof the hash existed by then. Memo readable with the recipient viewing key.',
    });
  });

  $('ver-btn').addEventListener('click', async () => {
    const f = $('ver-file').files[0];
    const expected = $('ver-hash').value.trim().toLowerCase();
    if (!f || !expected) { $('ver-out').textContent = 'Choose a file and paste a hash'; return; }
    const h = await Z.sha256Hex(f);
    $('ver-out').innerHTML = h === expected
      ? '<span class="ok">✓ File unchanged</span>'
      : `<span class="bad">✗ File differs</span><div class="mono">${h}</div>`;
  });

  // ---------- commit-reveal
  const commits = {};
  document.querySelectorAll('.player').forEach((p) => {
    p.querySelector('.commit').addEventListener('click', async () => {
      const move = p.querySelector('.move').value;
      commits[p.dataset.p] = await Z.commit(move);
      p.querySelector('.reveal').value = move;
      p.querySelector('.move').disabled = true;
      p.querySelector('.c').textContent = 'commitment: ' + commits[p.dataset.p].commitment +
        '\nmemo: ' + Z.recordMemo('rps', commits[p.dataset.p].commitment);
    });
  });

  $('game-reveal').addEventListener('click', async () => {
    if (!commits.A || !commits.B) { $('game-out').textContent = 'Both players must commit first'; return; }
    const r = {};
    for (const k of ['A', 'B']) {
      const move = document.querySelector(`.player[data-p="${k}"] .reveal`).value;
      r[k] = { move, ok: await Z.verifyCommit(move, commits[k].salt, commits[k].commitment) };
    }
    const cheat = ['A', 'B'].filter((k) => !r[k].ok);
    if (cheat.length) {
      $('game-out').innerHTML = `<span class="bad">✗ Player ${cheat.join(' & ')} changed their move after committing!</span>`;
      return;
    }
    const beats = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
    const res = r.A.move === r.B.move ? 'Draw' : beats[r.A.move] === r.B.move ? 'Player A wins' : 'Player B wins';
    $('game-out').innerHTML = `<span class="ok">✓ Both commitments verified.</span> A: ${r.A.move}, B: ${r.B.move} → <b>${res}</b>`;
  });
})();
