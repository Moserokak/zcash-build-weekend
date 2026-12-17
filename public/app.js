/* Campus Board UI. All text is inserted with textContent (no HTML injection). */
(function () {
  'use strict';
  const Z = window.ZcashUtils;
  const $ = (id) => document.getElementById(id);
  let me = { user: null, zcashmeEnabled: false, demoLogin: false };

  const PRIVACY = {
    anonymous: 'Stored: only the text and time. Not your IP, not your account, even if you are signed in.',
    pseudonym: 'Stored: text, time, your pseudonym and optional tip address. Nothing links it to you.',
    zcashme: 'Public: your ZcashMe name and your unified address (for tips). All your verified posts are linkable.',
  };

  // ---------- helpers
  async function api(path, opts = {}) {
    const res = await fetch(path, { headers: { 'content-type': 'application/json' }, credentials: 'same-origin', ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  function flash(msg, kind = 'info') {
    const el = $('flash');
    el.textContent = msg;
    el.className = 'flash ' + kind;
    el.hidden = false;
  }

  function shortAddr(a) { return a.length > 20 ? a.slice(0, 10) + '…' + a.slice(-6) : a; }

  function timeAgo(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    return new Date(ts).toLocaleDateString();
  }

  const identity = () => document.querySelector('input[name="identity"]:checked').value;

  // ---------- account / identity panel
  function renderAccount() {
    const acc = $('account');
    acc.textContent = '';
    if (me.user) {
      const span = document.createElement('span');
      span.textContent = (me.user.demo ? 'DEMO · ' : '✅ ') + (me.user.name || me.user.username);
      const out = document.createElement('button');
      out.className = 'ghost';
      out.textContent = 'Sign out';
      out.onclick = async () => { await api('/auth/logout', { method: 'POST' }); location.href = '/'; };
      acc.append(span, out);
    } else {
      acc.append(signInButton());
    }
    renderVerifiedFields();
  }

  function signInButton() {
    const a = document.createElement('a');
    a.className = 'button';
    a.href = '/auth/login';
    a.textContent = 'Sign in with ZcashMe';
    if (!me.zcashmeEnabled) { a.classList.add('disabled'); a.title = 'Not configured on this server (ZCASHME_CLIENT_ID)'; }
    return a;
  }

  function renderVerifiedFields() {
    const box = $('verified-fields');
    box.textContent = '';
    if (me.user) {
      const p = document.createElement('p');
      p.textContent = `Posting as ${me.user.name || me.user.username} · ${shortAddr(me.user.address)}` + (me.user.demo ? ' (DEMO account, not verified)' : '');
      box.append(p);
      return;
    }
    const p = document.createElement('p');
    p.textContent = 'ZcashMe proves you control a Zcash wallet: you send a tiny shielded payment (0.002 ZEC) and receive a one-time code in an encrypted memo. No password, no email.';
    box.append(p, signInButton());
    if (me.demoLogin) {
      const d = document.createElement('a');
      d.className = 'button ghost';
      d.href = '/auth/demo';
      d.textContent = 'Use demo account (testing only)';
      box.append(' ', d);
    }
  }

  function onIdentityChange() {
    const id = identity();
    $('pseudonym-fields').hidden = id !== 'pseudonym';
    $('verified-fields').hidden = id !== 'zcashme';
    $('privacy-note').textContent = PRIVACY[id];
    $('publish').disabled = id === 'zcashme' && !me.user;
  }

  // ---------- feed
  function renderPost(p) {
    const li = $('post-tpl').content.firstElementChild.cloneNode(true);
    const badge = li.querySelector('.badge');
    const author = li.querySelector('.author');
    const labels = { anonymous: ['🕶 Anonymous', 'b-anon'], pseudonym: ['🎭 Pseudonym', 'b-pseudo'], zcashme: ['✅ Verified Zcash', 'b-verified'], demo: ['DEMO (not verified)', 'b-demo'] };
    const [text, cls] = labels[p.identity] || ['?', ''];
    badge.textContent = text;
    badge.classList.add(cls);
    if (p.identity === 'zcashme' || p.identity === 'demo') {
      author.textContent = (p.displayName || p.username || '') + (p.username ? ` @${p.username}` : '');
      if (p.picture) { const img = li.querySelector('.avatar'); img.src = p.picture; img.hidden = false; }
    } else if (p.identity === 'pseudonym') {
      author.textContent = p.displayName;
    }
    const t = li.querySelector('time');
    t.textContent = timeAgo(p.createdAt);
    t.dateTime = new Date(p.createdAt).toISOString();
    li.querySelector('.post-body').textContent = p.body;

    const tipBtn = li.querySelector('.tip-btn');
    if (p.tipAddress) {
      tipBtn.hidden = false;
      tipBtn.onclick = () => openTip(p);
    }
    const rep = li.querySelector('.report-btn');
    rep.onclick = async () => {
      try {
        const r = await api(`/api/posts/${p.id}/report`, { method: 'POST', body: '{}' });
        rep.textContent = r.added ? '⚑ Reported' : '⚑ Already reported';
        rep.disabled = true;
        if (r.hidden) li.remove();
      } catch (e) { flash(e.message, 'error'); }
    };
    return li;
  }

  async function loadFeed() {
    try {
      const { posts } = await api('/api/posts');
      const feed = $('feed');
      feed.textContent = '';
      posts.forEach((p) => feed.append(renderPost(p)));
      $('empty').hidden = posts.length > 0;
    } catch (e) { flash('Could not load posts: ' + e.message, 'error'); }
  }

  // ---------- tips (ZIP-321)
  let tipPost = null;
  function openTip(p) {
    tipPost = p;
    $('tip-name').textContent = p.displayName || p.username || 'the author';
    $('tip-warning').hidden = p.tipAddressVerified;
    $('tip-amount').value = '0.01';
    updateTip();
    $('tip-dialog').showModal();
  }

  function updateTip() {
    if (!tipPost) return;
    try {
      const uri = Z.buildPaymentUri({
        address: tipPost.tipAddress,
        amount: $('tip-amount').value,
        memo: `Tip for Campus Board post #${tipPost.id}`,
      });
      $('tip-uri').value = uri;
      $('tip-open').href = uri;
      const el = $('tip-qr');
      el.textContent = '';
      if (typeof window.qrcode === 'function') {
        const qr = window.qrcode(0, 'M');
        qr.addData(uri, 'Byte');
        qr.make();
        const img = document.createElement('img');
        img.src = qr.createDataURL(6, 8);
        img.alt = 'Zcash payment QR code';
        el.append(img);
      } else {
        el.textContent = '(QR library failed to load; use the link below)';
      }
    } catch (e) {
      $('tip-uri').value = e.message;
    }
  }

  // ---------- compose
  async function publish() {
    $('compose-error').textContent = '';
    const payload = { body: $('body').value, identity: identity(), website: $('website').value };
    if (payload.identity === 'pseudonym') {
      payload.pseudonym = $('pseudonym').value;
      payload.tipAddress = $('tip-address').value.trim();
      if (payload.tipAddress) {
        const info = await Z.inspectAddress(payload.tipAddress);
        if (!info.valid) { $('compose-error').textContent = 'Tip address: ' + info.reason; return; }
        if (!info.shielded) { $('compose-error').textContent = 'Tip address must be shielded (u1… or zs1…)'; return; }
      }
    }
    $('publish').disabled = true;
    try {
      const { post } = await api('/api/posts', { method: 'POST', body: JSON.stringify(payload) });
      $('body').value = '';
      $('count').textContent = '0';
      $('feed').prepend(renderPost(post));
      $('empty').hidden = true;
    } catch (e) {
      $('compose-error').textContent = e.message;
    } finally {
      onIdentityChange();
    }
  }

  // ---------- init
  async function init() {
    const params = new URLSearchParams(location.search);
    if (params.get('error')) flash(params.get('error'), 'error');
    if (params.get('signedin')) flash('Signed in. You can now post as verified.', 'ok');
    if (params.toString()) history.replaceState(null, '', '/');

    try { me = await api('/api/me'); } catch { /* keep defaults */ }
    renderAccount();
    if (params.get('signedin')) document.querySelector('input[value="zcashme"]').checked = true;
    onIdentityChange();

    document.querySelectorAll('input[name="identity"]').forEach((r) => r.addEventListener('change', onIdentityChange));
    $('body').addEventListener('input', () => { $('count').textContent = $('body').value.length; });
    $('publish').addEventListener('click', publish);
    $('refresh').addEventListener('click', loadFeed);
    $('tip-amount').addEventListener('input', updateTip);
    await loadFeed();
    setInterval(loadFeed, 30000);
  }

  init();
})();
