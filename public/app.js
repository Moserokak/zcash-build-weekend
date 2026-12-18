/* Campus Board UI. All text is inserted with textContent (no HTML injection). */
(function () {
  'use strict';
  const Z = window.ZcashUtils;
  const I = window.I18N;
  const t = I.t;
  const $ = (id) => document.getElementById(id);
  let me = { user: null, zcashmeEnabled: false, demoLogin: false };

  // ---------- helpers
  async function api(path, opts = {}) {
    const res = await fetch(path, { headers: { 'content-type': 'application/json' }, credentials: 'same-origin', ...opts });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(I.serverError(data.error || `Request failed (${res.status})`));
    return data;
  }

  // msg can be a function so the message is re-translated when the language changes.
  let flashMsg = null;
  function flash(msg, kind = 'info') {
    const el = $('flash');
    flashMsg = msg;
    el.textContent = typeof msg === 'function' ? msg() : msg;
    el.className = 'flash ' + kind;
    el.hidden = false;
  }

  function shortAddr(a) { return a.length > 20 ? a.slice(0, 10) + '…' + a.slice(-6) : a; }

  function timeAgo(ts) {
    const s = Math.round((Date.now() - ts) / 1000);
    if (s < 60) return t('time.justNow');
    if (s < 3600) return t('time.min', { n: Math.floor(s / 60) });
    if (s < 86400) return t('time.h', { n: Math.floor(s / 3600) });
    return new Date(ts).toLocaleDateString(I.locale);
  }

  const identity = () => document.querySelector('input[name="identity"]:checked').value;

  // ---------- language switch
  function renderLangSwitch() {
    const box = $('lang-switch');
    box.textContent = '';
    box.setAttribute('aria-label', t('lang.label'));
    for (const l of I.LANGS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ghost lang';
      b.dataset.lang = l.code;
      b.textContent = l.label;
      b.setAttribute('aria-pressed', String(l.code === I.lang));
      b.onclick = () => I.setLang(l.code);
      box.append(b);
    }
  }

  // ---------- account / identity panel
  function renderAccount() {
    const acc = $('account');
    acc.textContent = '';
    if (me.user) {
      const span = document.createElement('span');
      span.textContent = (me.user.demo ? 'DEMO · ' : '✅ ') + (me.user.name || me.user.username);
      const out = document.createElement('button');
      out.className = 'ghost';
      out.textContent = t('account.signOut');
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
    a.textContent = t('account.signIn');
    if (!me.zcashmeEnabled) { a.classList.add('disabled'); a.title = t('account.notConfigured'); }
    return a;
  }

  function renderVerifiedFields() {
    const box = $('verified-fields');
    box.textContent = '';
    if (me.user) {
      const p = document.createElement('p');
      p.textContent = t('account.postingAs', { name: me.user.name || me.user.username, addr: shortAddr(me.user.address) })
        + (me.user.demo ? t('account.demoSuffix') : '');
      box.append(p);
      return;
    }
    const p = document.createElement('p');
    p.textContent = t('account.explain');
    box.append(p, signInButton());
    if (me.demoLogin) {
      const d = document.createElement('a');
      d.className = 'button ghost';
      d.href = '/auth/demo';
      d.textContent = t('account.demo');
      box.append(' ', d);
    }
  }

  function onIdentityChange() {
    const id = identity();
    $('pseudonym-fields').hidden = id !== 'pseudonym';
    $('verified-fields').hidden = id !== 'zcashme';
    $('privacy-note').textContent = t('privacy.' + id);
    $('publish').disabled = id === 'zcashme' && !me.user;
  }

  // ---------- feed
  const BADGE_CLASS = { anonymous: 'b-anon', pseudonym: 'b-pseudo', zcashme: 'b-verified', demo: 'b-demo' };

  function renderPost(p) {
    const li = $('post-tpl').content.firstElementChild.cloneNode(true);
    const badge = li.querySelector('.badge');
    const author = li.querySelector('.author');
    if (BADGE_CLASS[p.identity]) {
      badge.textContent = t('badge.' + p.identity);
      badge.classList.add(BADGE_CLASS[p.identity]);
    } else {
      badge.textContent = '?';
    }
    if (p.identity === 'zcashme' || p.identity === 'demo') {
      author.textContent = (p.displayName || p.username || '') + (p.username ? ` @${p.username}` : '');
      if (p.picture) { const img = li.querySelector('.avatar'); img.src = p.picture; img.hidden = false; }
    } else if (p.identity === 'pseudonym') {
      author.textContent = p.displayName;
    }
    const time = li.querySelector('time');
    time.textContent = timeAgo(p.createdAt);
    time.dateTime = new Date(p.createdAt).toISOString();
    li.querySelector('.post-body').textContent = p.body;

    const tipBtn = li.querySelector('.tip-btn');
    tipBtn.textContent = t('post.tip');
    if (p.tipAddress) {
      tipBtn.hidden = false;
      tipBtn.onclick = () => openTip(p);
    }
    const rep = li.querySelector('.report-btn');
    rep.textContent = t('post.report');
    rep.onclick = async () => {
      try {
        const r = await api(`/api/posts/${p.id}/report`, { method: 'POST', body: '{}' });
        rep.textContent = r.added ? t('post.reported') : t('post.alreadyReported');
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
    } catch (e) { flash(t('feed.loadFailed', { msg: e.message }), 'error'); }
  }

  // ---------- tips (ZIP-321)
  let tipPost = null;
  function renderTipTitle() {
    if (tipPost) $('tip-title').textContent = t('tip.title', { name: tipPost.displayName || tipPost.username || t('tip.theAuthor') });
  }

  function openTip(p) {
    tipPost = p;
    renderTipTitle();
    $('tip-warning').hidden = p.tipAddressVerified;
    $('tip-amount').value = '0.01';
    updateTip();
    $('tip-dialog').showModal();
  }

  function updateTip() {
    if (!tipPost) return;
    try {
      // The memo stays in English on purpose: it is read by the author's wallet, not by this page.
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
        img.alt = t('tip.qrAlt');
        el.append(img);
      } else {
        el.textContent = t('tip.qrFailed');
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
        if (!info.valid) { $('compose-error').textContent = t('err.tipAddress', { reason: info.reason }); return; }
        if (!info.shielded) { $('compose-error').textContent = t('err.tipShielded'); return; }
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

  // Re-draw everything built in JS when the language changes.
  function onLangChange() {
    renderLangSwitch();
    renderAccount();
    onIdentityChange();
    renderTipTitle();
    if (tipPost) updateTip();
    $('compose-error').textContent = '';
    if (typeof flashMsg === 'function') $('flash').textContent = flashMsg();
    loadFeed();
  }

  // ---------- init
  async function init() {
    I.apply();
    renderLangSwitch();
    I.onChange(onLangChange);

    const params = new URLSearchParams(location.search);
    if (params.get('error')) flash(I.serverError(params.get('error')), 'error');
    if (params.get('signedin')) flash(() => t('account.signedIn'), 'ok');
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
