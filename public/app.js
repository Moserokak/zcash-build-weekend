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
    // A toast under the navbar: click to dismiss, hides itself after a while.
    clearTimeout(flash.timer);
    el.onclick = () => { el.hidden = true; };
    flash.timer = setTimeout(() => { el.hidden = true; }, kind === 'error' ? 9000 : 7000);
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
      span.textContent = (me.user.demo ? 'DEMO · ' : '') + (me.user.name || me.user.username);
      const out = document.createElement('button');
      out.className = 'ghost';
      out.textContent = t('account.signOut');
      out.onclick = async () => { await api('/auth/logout', { method: 'POST' }); location.href = '/'; };
      acc.append(span, out);
    } else {
      acc.append(signInButton());
      // ZcashMe can't be used on this server (no client ID): offer the labelled demo account right here.
      if (!me.zcashmeEnabled && me.demoLogin) {
        const d = document.createElement('a');
        d.className = 'button demo-signin';
        d.href = '/auth/demo';
        d.textContent = t('account.demoShort');
        acc.append(d);
      }
    }
    renderVerifiedFields();
  }

  function signInButton() {
    const a = document.createElement('a');
    a.className = 'button';
    a.href = '/auth/login';
    a.textContent = t('account.signIn');
    if (!me.zcashmeEnabled) {
      // Not a dead button: explain why ZcashMe is off here and what to use instead.
      a.classList.add('ghost', 'zm-off');
      a.title = t('account.notConfigured');
      a.onclick = (e) => { e.preventDefault(); flash(() => t(me.demoLogin ? 'account.zmOffDemo' : 'account.zmOff'), 'info'); };
    }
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
    if (id === 'pseudonym') renderKeyStatus();
    $('verified-fields').hidden = id !== 'zcashme';
    $('privacy-note').textContent = t('privacy.' + id);
    $('publish').disabled = id === 'zcashme' && !me.user;
  }

  // ---------- feed
  const BADGE_CLASS = { anonymous: 'b-anon', pseudonym: 'b-pseudo', zcashme: 'b-verified', demo: 'b-demo' };

  // Reply drafts survive feed refreshes and language switches: postId -> {open, text, identity, nick}
  const drafts = new Map();

  function setupReplyForm(p, replyBtn, form, repliesEl) {
    const d = drafts.get(p.id) || { open: false, text: '', identity: 'anonymous', nick: '' };
    drafts.set(p.id, d);
    const body = form.querySelector('.reply-body');
    const sel = form.querySelector('.reply-identity');
    const nick = form.querySelector('.reply-nick');
    const sendBtn = form.querySelector('.reply-send');
    const err = form.querySelector('.reply-error');

    replyBtn.textContent = t('post.reply') + (p.replies && p.replies.length ? ` · ${p.replies.length}` : '');
    body.placeholder = t('reply.placeholder');
    nick.placeholder = t('reply.nick');
    sendBtn.textContent = t('reply.send');
    sel.setAttribute('aria-label', t('reply.as'));
    // In a verified-only thread the only way to answer is as a signed-in wallet.
    const lockedNote = form.querySelector('.reply-locked');
    const mustSignIn = p.verifiedOnly && !me.user;
    lockedNote.hidden = !mustSignIn;
    lockedNote.textContent = t('reply.verifiedOnlyNote');
    if (mustSignIn) {
      // Offer the way in right here; after signing in the reply form opens again on this post.
      const go = me.zcashmeEnabled || !me.demoLogin ? signInButton() : Object.assign(document.createElement('a'),
        { className: 'button', href: '/auth/demo', textContent: t('account.demo') });
      go.classList.add('reply-signin');
      go.addEventListener('click', () => sessionStorage.setItem('cb_reply_after_login', String(p.id)));
      lockedNote.append(' ', go);
    }
    body.hidden = mustSignIn;
    form.querySelector('.reply-row').hidden = mustSignIn;
    if (p.verifiedOnly) d.identity = 'zcashme';
    for (const id of p.verifiedOnly ? ['zcashme'] : ['anonymous', 'pseudonym', 'zcashme']) {
      const o = document.createElement('option');
      o.value = id;
      const locked = id === 'zcashme' && !me.user;
      o.textContent = locked ? t('reply.verifiedNeedsSignIn') : t('badge.' + id);
      o.disabled = locked;
      sel.append(o);
    }
    if (d.identity === 'zcashme' && !me.user) d.identity = 'anonymous';
    sel.value = d.identity;
    body.value = d.text;
    nick.value = d.nick;

    const sync = () => { d.text = body.value; d.identity = sel.value; d.nick = nick.value; nick.hidden = sel.value !== 'pseudonym'; };
    const setOpen = (open) => { d.open = open; form.hidden = !open; replyBtn.setAttribute('aria-expanded', String(open)); };
    sync();
    setOpen(d.open);
    body.oninput = sync;
    sel.onchange = sync;
    nick.oninput = sync;
    replyBtn.onclick = () => {
      setOpen(!d.open);
      if (!d.open) return;
      if (mustSignIn) { lockedNote.classList.remove('shake'); void lockedNote.offsetWidth; lockedNote.classList.add('shake'); }
      else body.focus();
    };

    sendBtn.onclick = async () => {
      err.textContent = '';
      const payload = { body: body.value, identity: sel.value, parentId: p.id };
      if (sel.value === 'pseudonym') { payload.pseudonym = nick.value; await signPseudonym(payload); }
      sendBtn.disabled = true;
      try {
        const { post } = await api('/api/posts', { method: 'POST', body: JSON.stringify(payload) });
        repliesEl.append(renderPost(post, true));
        p.replies = [...(p.replies || []), post];
        renderTalk(form.closest('.post').querySelector('.talk'), p.replies);
        replyBtn.textContent = t('post.reply') + ` · ${repliesEl.children.length}`;
        body.value = '';
        sync();
        setOpen(false);
      } catch (e) {
        err.textContent = e.message;
      } finally {
        sendBtn.disabled = false;
      }
    };
  }

  // ---------- translation: the server translates public post text (src/translate.js) and caches it.
  // The reader's browser only talks to this server; Google Translate is just a link the reader may click.
  const trCache = new Map(); // "id:lang" -> translated text, or null if it failed
  const trInFlight = new Map(); // "id:lang" -> Promise
  const showOriginal = new Set(); // post ids the reader switched back to the original

  function serverCanTranslate(from, to) {
    const tr = me.translate || {};
    if (!tr.provider || tr.provider === 'off') return false;
    return (from !== 'kk' && to !== 'kk') || Boolean(tr.kazakh);
  }

  function fetchTranslation(id, to) {
    const key = `${id}:${to}`;
    if (!trInFlight.has(key)) {
      trInFlight.set(key, api(`/api/posts/${id}/translation?to=${to}`)
        .then((d) => { trCache.set(key, d.text); }, () => { trCache.set(key, null); })
        .finally(() => trInFlight.delete(key)));
    }
    return trInFlight.get(key);
  }

  function googleFallback(box, p, from, to) {
    box.textContent = '';
    const note = document.createElement('small');
    note.textContent = t('post.translateUnavailable') + ' ';
    const a = document.createElement('a');
    a.href = `https://translate.google.com/?sl=${from}&tl=${to}&op=translate&text=${encodeURIComponent(p.body)}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = t('post.openGoogle');
    const warn = document.createElement('small');
    warn.textContent = ' ' + t('post.googleNote');
    box.append(note, a, warn);
    box.hidden = false;
  }

  function setupTranslate(p, li) {
    const bodyEl = li.querySelector('.post-body');
    const box = li.querySelector('.translation');
    const btn = li.querySelector('.translate-btn');
    const from = p.lang || I.detectLang(p.body);
    const to = I.lang;
    if (!from || from === to) return; // already in the reader's language
    const key = `${p.id}:${to}`;

    // Can't translate here: offer the Google link on request.
    if (!serverCanTranslate(from, to) || trCache.get(key) === null) {
      box.hidden = true;
      btn.hidden = false;
      btn.textContent = t('post.translate');
      btn.onclick = () => { if (box.hidden) googleFallback(box, p, from, to); else box.hidden = true; };
      return;
    }

    const draw = () => {
      const text = trCache.get(key);
      box.textContent = '';
      box.hidden = false;
      const note = document.createElement('small');
      if (text === undefined) { note.textContent = t('tr.translating'); box.append(note); return; }
      const original = showOriginal.has(p.id);
      bodyEl.textContent = original ? p.body : text;
      bodyEl.lang = original ? from : to;
      note.textContent = t('tr.from.' + from) + ' · ';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'link-btn';
      toggle.textContent = original ? t('tr.showTranslation') : t('tr.showOriginal');
      toggle.onclick = () => { if (original) showOriginal.delete(p.id); else showOriginal.add(p.id); draw(); };
      box.append(note, toggle);
    };
    draw();
    if (!trCache.has(key)) {
      fetchTranslation(p.id, to).then(() => {
        if (!li.isConnected) return;
        if (trCache.get(key) === null) setupTranslate(p, li); else draw();
      });
    }
  }

  function renderPost(p, isReply = false) {
    const li = $('post-tpl').content.firstElementChild.cloneNode(true);
    li.dataset.id = String(p.id);
    const badge = li.querySelector('.badge');
    const author = li.querySelector('.author');
    const tag = li.querySelector('.board-tag');
    if (isReply) {
      tag.remove();
    } else {
      tag.textContent = t('board.' + (p.board || 'campus'));
      tag.classList.add('tab-' + (p.board || 'campus'));
    }
    const lock = li.querySelector('.lock-tag');
    if (p.verifiedOnly && !isReply) { lock.hidden = false; lock.textContent = t('post.verifiedOnly'); li.classList.add('locked'); }
    else lock.remove();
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
    // zcash.me: "tips → zcash.me/name" on pseudonym posts, profile link on real ZcashMe posts (never on DEMO).
    const zm = li.querySelector('.zm-link');
    const zmName = p.tipProfile ? p.tipProfile.username : (p.identity === 'zcashme' && p.username ? p.username : null);
    if (zmName) {
      zm.hidden = false;
      zm.href = ZCASHME_BASE + encodeURIComponent(zmName);
      if (p.tipProfile) {
        zm.textContent = t('zm.chip', { name: zmName }) + (p.tipProfile.addressVerified ? ' ✓' : '');
        zm.title = t('zm.chipTitle', { name: zmName });
        zm.classList.add(p.tipProfile.addressVerified ? 'zm-ok' : 'zm-warn');
      } else {
        zm.textContent = t('zm.author', { name: zmName });
        zm.classList.add('zm-ok');
      }
    } else zm.remove();
    const time = li.querySelector('time');
    time.textContent = timeAgo(p.createdAt);
    time.dateTime = new Date(p.createdAt).toISOString();
    li.querySelector('.post-body').textContent = p.body;
    setupTranslate(p, li);

    // Sealed answers: tag on sealed posts, "Seal" button for the signed-in author.
    const keyTag = li.querySelector('.key-tag');
    if (p.keyFp) {
      keyTag.hidden = false;
      keyTag.textContent = '#' + p.keyFp;
      keyTag.title = t('pk.tagTitle');
    } else keyTag.remove();
    const sealTag = li.querySelector('.seal-tag');
    if (p.seal) {
      sealTag.hidden = false;
      sealTag.textContent = t('seal.tag');
      sealTag.onclick = () => openSeal(p);
    } else sealTag.remove();
    const sealBtn = li.querySelector('.seal-btn');
    sealBtn.textContent = t('seal.btn');
    if (!p.seal && me.user && (p.identity === 'zcashme' || p.identity === 'demo') && p.username === me.user.username) {
      sealBtn.hidden = false;
      sealBtn.onclick = () => openSeal(p);
    }

    const tipBtn = li.querySelector('.tip-btn');
    tipBtn.textContent = t('post.tip');
    if (p.tipAddress) {
      tipBtn.hidden = false;
      tipBtn.onclick = () => openTip(p);
      const msgBtn = li.querySelector('.msg-btn');
      msgBtn.textContent = t('post.msg');
      msgBtn.hidden = false;
      msgBtn.onclick = () => openTip(p, 'msg');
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

    const replyBtn = li.querySelector('.reply-btn');
    const repliesEl = li.querySelector('.replies');
    const form = li.querySelector('.reply-form');
    if (isReply) {
      li.classList.add('reply');
      replyBtn.remove();
      repliesEl.remove();
      form.remove();
      li.querySelector('.talk').remove();
    } else {
      (p.replies || []).forEach((r) => repliesEl.append(renderPost(r, true)));
      renderTalk(li.querySelector('.talk'), p.replies || []);
      setupReplyForm(p, replyBtn, form, repliesEl);
    }
    return li;
  }

  // "Who's talking here": how many replies come from each identity level, as counts and a bar.
  const TALK_ORDER = ['zcashme', 'demo', 'pseudonym', 'anonymous'];
  function renderTalk(el, replies) {
    el.textContent = '';
    el.hidden = replies.length === 0;
    if (el.hidden) return;
    const n = {};
    replies.forEach((r) => { n[r.identity] = (n[r.identity] || 0) + 1; });
    const label = document.createElement('span');
    label.className = 'talk-label';
    label.textContent = t('talk.label');
    const counts = document.createElement('span');
    counts.className = 'talk-counts';
    const bar = document.createElement('span');
    bar.className = 'talk-bar';
    bar.setAttribute('aria-hidden', 'true');
    for (const id of TALK_ORDER) {
      if (!n[id]) continue;
      const c = document.createElement('span');
      c.className = 'badge ' + BADGE_CLASS[id];
      c.textContent = `${t('badge.' + id)} × ${n[id]}`;
      counts.append(c);
      const seg = document.createElement('i');
      seg.className = BADGE_CLASS[id];
      seg.style.flexGrow = String(n[id]);
      bar.append(seg);
    }
    el.append(label, counts, bar);
  }

  // ---------- boards
  // Keep the ids in sync with BOARDS in src/validate.js.
  const BOARDS = [
    { id: 'campus', icon: '' },
    { id: 'study', icon: '' },
    { id: 'dorms', icon: '' },
    { id: 'market', icon: '' },
    { id: 'clubs', icon: '' },
  ];
  let currentBoard = null; // null = all boards
  let composeBoard = 'campus';
  let boardCounts = {};
  let feedSeq = 0;

  function renderBoardTabs() {
    const nav = $('board-tabs');
    nav.textContent = '';
    nav.setAttribute('aria-label', t('boards.label'));
    const total = Object.values(boardCounts).reduce((a, b) => a + b, 0);
    for (const b of [{ id: null, icon: '' }, ...BOARDS]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab tab-' + (b.id || 'all');
      btn.setAttribute('aria-pressed', String(currentBoard === b.id));
      const n = b.id ? boardCounts[b.id] || 0 : total;
      const label = document.createElement('span');
      label.textContent = t('board.' + (b.id || 'all'));
      const count = document.createElement('span');
      count.className = 'tab-count';
      count.textContent = String(n);
      btn.append(label, count);
      btn.onclick = () => {
        currentBoard = b.id;
        if (b.id) { composeBoard = b.id; renderBoardPick(); }
        loadFeed();
      };
      nav.append(btn);
    }
  }

  function renderBoardPick() {
    const box = $('board-pick');
    box.textContent = '';
    for (const b of BOARDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip tab-' + b.id;
      btn.setAttribute('aria-pressed', String(composeBoard === b.id));
      btn.textContent = t('board.' + b.id);
      btn.onclick = () => { composeBoard = b.id; renderBoardPick(); };
      box.append(btn);
    }
  }

  async function loadFeed(auto = false) {
    // Don't redraw under someone who is typing a reply.
    if (auto && document.activeElement && document.activeElement.closest('.reply-form')) return;
    const seq = ++feedSeq; // only the newest request may draw (tabs can be clicked while loading)
    try {
      const data = await api('/api/posts' + (currentBoard ? `?board=${encodeURIComponent(currentBoard)}` : ''));
      if (seq !== feedSeq) return;
      boardCounts = data.boardCounts || {};
      renderBoardTabs();
      const feed = $('feed');
      feed.textContent = '';
      data.posts.forEach((p) => feed.append(renderPost(p)));
      $('empty').textContent = t(currentBoard ? 'feed.emptyBoard' : 'feed.empty');
      $('empty').hidden = data.posts.length > 0;
    } catch (e) { flash(t('feed.loadFailed', { msg: e.message }), 'error'); }
  }

  // ---------- tips (ZIP-321)
  // Mode 'msg' is the same ZIP-321 request with the reader's own words in the memo: a private message that
  // travels inside the shielded transaction. It is built here in the browser and never sent to our server.
  let tipPost = null; let tipMode = 'tip';
  function renderTipTitle() {
    if (!tipPost) return;
    const name = tipPost.displayName || tipPost.username || t('tip.theAuthor');
    $('tip-title').textContent = t(tipMode === 'msg' ? 'msg.title' : 'tip.title', { name });
    $('tip-help').textContent = t(tipMode === 'msg' ? 'msg.help' : 'tip.help');
    $('msg-box').hidden = tipMode !== 'msg';
  }

  function openTip(p, mode = 'tip') {
    tipPost = p; tipMode = mode;
    renderTipTitle();
    renderTipNotes(p);
    if (mode === 'msg') {
      $('msg-text').value = ''; $('msg-reply').value = '';
      setTipCurrency('zec', true);
      $('tip-amount').value = '0.0001';
    } else setTipCurrency('kzt', true);
    updateTip();
    $('tip-dialog').showModal();
    loadRate();
  }

  function renderTipNotes(p) {
    const zmNote = $('tip-zm');
    if (p.tipProfile) {
      $('tip-warning').hidden = true;
      zmNote.hidden = false;
      zmNote.textContent = t(p.tipProfile.addressVerified ? 'tip.zmVerified' : 'tip.zmUnverified', { name: p.tipProfile.username });
      zmNote.classList.toggle('warning', !p.tipProfile.addressVerified);
    } else {
      zmNote.hidden = true;
      $('tip-warning').hidden = p.tipAddressVerified;
    }
    const linksBox = $('tip-zm-links');
    linksBox.hidden = true; linksBox.textContent = '';
    if (p.tipProfile) loadZmLinks(p.tipProfile.username, linksBox);
  }

  // ---- tip amount in tenge (rate comes from our server, cached there)
  let tipCur = 'kzt'; let rate = null; let rateLoading = null;
  function fmtNum(n, max = 0) { return Number(n).toLocaleString(I.locale, { maximumFractionDigits: max }); }
  function kztToZec(kzt, r) {
    if (!(kzt > 0) || !(r > 0)) return null;
    const zat = Math.max(1, Math.round((kzt / r) * 1e8));
    return (zat / 1e8).toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  }
  async function loadRate() {
    if (rate) return;
    rateLoading ||= api('/api/rate').then((r) => { rate = r; }).catch(() => { rate = null; if (tipCur === 'kzt') setTipCurrency('zec'); });
    await rateLoading; rateLoading = null;
    if (!rate && tipCur === 'kzt') setTipCurrency('zec');
    updateTip();
  }
  function setTipCurrency(cur, initial = false) {
    const input = $('tip-amount');
    if (!initial && cur !== tipCur && rate) {
      const v = Number(input.value);
      input.value = cur === 'kzt' ? String(Math.round(v * rate.zecKzt)) : (kztToZec(v, rate.zecKzt) || '0.01');
    } else if (initial || !rate) input.value = cur === 'kzt' ? '1000' : '0.01';
    tipCur = cur;
    input.step = cur === 'kzt' ? '100' : '0.0001';
    input.min = cur === 'kzt' ? '1' : '0.0001';
    $('tip-amount-label').textContent = t(cur === 'kzt' ? 'tip.amountKzt' : 'tip.amount');
    document.querySelectorAll('.cur').forEach((b) => b.classList.toggle('active', b.dataset.cur === cur));
    if (!initial) updateTip();
  }
  function tipZecAmount() {
    const v = $('tip-amount').value;
    if (tipCur === 'zec') return v;
    return rate ? kztToZec(Number(v), rate.zecKzt) : null;
  }
  async function loadZmLinks(name, box) {
    try {
      const { profile } = await api('/api/zcashme/' + encodeURIComponent(name));
      if (!profile.links.length && !profile.displayName) return;
      box.textContent = '';
      const head = document.createElement('span');
      head.textContent = (profile.displayName ? profile.displayName + ' · ' : '') + (profile.links.length ? t('tip.zmLinks') + ' ' : '');
      box.append(head);
      for (const l of profile.links) {
        const a = document.createElement('a');
        a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.textContent = (l.platform ? l.platform + ': ' : '') + (l.label || l.url.replace(/^https:\/\//, ''));
        box.append(a);
      }
      box.hidden = false;
    } catch { /* the chip and the note already say where tips go */ }
  }

  function updateTip() {
    if (!tipPost) return;
    const conv = $('tip-conv');
    if (rate) {
      const zec = tipZecAmount();
      const r = fmtNum(rate.zecKzt);
      const line = tipCur === 'kzt'
        ? t('tip.convKzt', { zec: zec || '—', rate: r })
        : t('tip.conv', { kzt: fmtNum(Number($('tip-amount').value) * rate.zecKzt), rate: r });
      conv.textContent = line + ' — ' + t('tip.convNote', { source: rate.source === 'coingecko' ? 'CoinGecko' : 'fallback' });
      conv.hidden = false;
    } else if (tipCur === 'zec' && rateLoading === null) {
      conv.hidden = true;
    }
    renderAddrCheck(tipPost.tipAddress);
    $('msg-error').textContent = '';
    try {
      // The tip memo stays in English on purpose: it is read by the author's wallet, not by this page.
      let memo = `Tip for Campus Board post #${tipPost.id}`;
      if (tipMode === 'msg') {
        memo = buildMessageMemo(tipPost.id, $('msg-text').value, $('msg-reply').value);
        const bytes = new TextEncoder().encode(memo).length;
        $('msg-bytes').textContent = t('msg.bytes', { n: bytes });
        $('msg-bytes').classList.toggle('error', bytes > 512);
        if (!$('msg-text').value.trim()) throw new Error(t('msg.empty'));
        if (bytes > 512) throw new Error(t('msg.tooLong'));
      }
      const uri = Z.buildPaymentUri({
        address: tipPost.tipAddress,
        amount: tipZecAmount() || '',
        memo,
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
      $('tip-uri').value = '';
      $('tip-open').removeAttribute('href');
      $('tip-qr').textContent = '';
      if (tipMode === 'msg') $('msg-error').textContent = e.message;
      else $('tip-uri').value = e.message;
    }
  }

  // The memo the author's wallet will show. The trailer says where it came from; the reply address is optional
  // and goes in only when it looks like a shielded address, so a typo is caught before the money is spent.
  function buildMessageMemo(postId, text, replyTo) {
    const lines = [text.trim(), '', `— via Campus Board, post #${postId}`];
    const r = replyTo.trim();
    if (r) {
      if (!/^(u1|utest1|zs1|ztestsapling1)[0-9a-z]{20,}$/.test(r)) throw new Error(t('msg.badReply'));
      lines.push('Reply-to: ' + r);
    }
    return lines.join('\n');
  }

  // Address-substitution check: clipboard malware swaps a copied address for its own, so the reader
  // compares the first and last characters with what their wallet shows before sending.
  function renderAddrCheck(addr) {
    const el = $('tip-check');
    el.textContent = '';
    if (!addr) return;
    const b = (s) => { const x = document.createElement('b'); x.textContent = s; return x; };
    const [pre, rest] = t('tip.check').split('{start}');
    const [mid, end] = rest.split('{end}');
    el.append(pre, b(addr.slice(0, 10)), mid, b(addr.slice(-8)), end);
  }

  // ---------- sealed answers
  // Same bytes as src/seal.js sealCanonical(): the browser recomputes the fingerprint itself.
  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let sealInfo = null; let sealPost = null;
  function qrInto(el, text) {
    el.textContent = '';
    if (typeof window.qrcode !== 'function') { el.textContent = t('tip.qrFailed'); return; }
    const qr = window.qrcode(0, 'M');
    qr.addData(text, 'Byte');
    qr.make();
    const img = document.createElement('img');
    img.src = qr.createDataURL(5, 8);
    img.alt = t('tip.qrAlt');
    el.append(img);
  }
  async function openSeal(p) {
    sealPost = p;
    try { sealInfo = await api(`/api/posts/${p.id}/seal`); } catch (e) { flash(e.message, 'error'); return; }
    renderSeal();
    $('seal-dialog').showModal();
  }
  function renderSeal() {
    const s = sealInfo;
    if (!s) return;
    const sealed = Boolean(s.seal);
    $('seal-title').textContent = t(sealed ? 'seal.titleSealed' : 'seal.title');
    $('seal-intro').textContent = t('seal.intro');
    $('seal-hash-label').textContent = sealed ? t('seal.hashLabel') : t('seal.notSealed');
    $('seal-hash').textContent = sealed ? s.seal.hash : s.hash;
    $('seal-close').textContent = t('seal.close');
    const status = $('seal-status');
    status.hidden = !sealed;
    if (sealed) {
      status.textContent = t(s.seal.intact ? 'seal.okStatus' : 'seal.badStatus');
      status.className = 'seal-status ' + (s.seal.intact ? 'ok' : 'bad');
      const a = document.createElement(s.seal.explorer ? 'a' : 'code');
      a.textContent = s.seal.txid.slice(0, 10) + '…' + s.seal.txid.slice(-6);
      if (s.seal.explorer) { a.href = s.seal.explorer; a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      status.append(a);
    }
    // Sending part: only for the author of an unsealed post.
    const send = $('seal-send');
    send.hidden = sealed || !s.canSeal;
    $('seal-error').textContent = '';
    const status2 = !sealed && !s.target ? t('err.sealOff') : '';
    $('seal-check-off').textContent = status2;
    $('seal-check-off').hidden = !status2;
    if (!send.hidden) {
      $('seal-how').textContent = t(s.target.kind === 'board' ? 'seal.howBoard' : 'seal.howAuthor', { amount: s.amount });
      $('seal-txid-label').textContent = t('seal.txid');
      $('seal-save').textContent = t('seal.save');
      $('seal-open').textContent = t('seal.open');
      try {
        const uri = Z.buildPaymentUri({ address: s.target.address, amount: s.amount, memo: s.memo });
        $('seal-uri').value = uri;
        $('seal-open').href = uri;
        qrInto($('seal-qr'), uri);
      } catch (e) { $('seal-uri').value = e.message; }
    }
    // Checking part: edit the text, the browser recomputes the fingerprint.
    $('seal-check').hidden = !sealed;
    if (sealed) {
      $('seal-check-title').firstElementChild.textContent = t('seal.checkTitle');
      $('seal-try').value = JSON.parse(s.canonical)[5];
      $('seal-memo-help').textContent = t('seal.memoHelp');
      $('seal-memo').textContent = s.memo;
      $('seal-proof').href = `/api/posts/${sealPost.id}/proof`;
      $('seal-proof').textContent = t('seal.proof');
      $('seal-proof-help').textContent = t('seal.proofHelp');
      checkSealText();
    }
  }
  async function checkSealText() {
    if (!sealInfo || !sealInfo.seal) return;
    const parts = JSON.parse(sealInfo.canonical);
    parts[5] = $('seal-try').value;
    const h = await sha256Hex(JSON.stringify(parts));
    const ok = h === sealInfo.seal.hash;
    const r = $('seal-result');
    r.className = 'seal-result ' + (ok ? 'ok' : 'bad');
    r.textContent = t(ok ? 'seal.match' : 'seal.nomatch') + ' · ' + h.slice(0, 16) + '…';
  }
  async function saveSeal() {
    try {
      await api(`/api/posts/${sealPost.id}/seal`, { method: 'POST', body: JSON.stringify({ txid: $('seal-txid').value.trim() }) });
      $('seal-txid').value = '';
      sealInfo = await api(`/api/posts/${sealPost.id}/seal`);
      renderSeal();
      flash(() => t('seal.done'), 'ok');
      loadFeed(true);
    } catch (e) { $('seal-error').textContent = e.message; }
  }

  // ---------- zcash.me directory (public lookup, done by our server)
  const ZCASHME_BASE = 'https://zcash.me/';
  function zcashMeName(v) {
    const m = String(v).trim().match(/^(?:https?:\/\/)?(?:www\.)?zcash\.me\/([A-Za-z0-9][A-Za-z0-9._-]{0,63})\/?$/i) || String(v).trim().match(/^@([A-Za-z0-9][A-Za-z0-9._-]{0,63})$/);
    return m ? m[1] : null;
  }
  let zmTimer = null; let zmSeq = 0;
  function onTipAddressInput() {
    const box = $('zm-preview');
    const name = zcashMeName($('tip-address').value);
    clearTimeout(zmTimer);
    box.className = 'zm-preview';
    if (!name) { box.hidden = true; return; }
    box.hidden = false;
    box.textContent = t('zm.checking');
    const seq = ++zmSeq;
    zmTimer = setTimeout(async () => {
      try {
        const { profile } = await api('/api/zcashme/' + encodeURIComponent(name));
        if (seq !== zmSeq) return;
        box.textContent = t(profile.addressVerified ? 'zm.verified' : 'zm.unverified', { name: profile.username }) +
          (profile.displayName ? ` · ${profile.displayName}` : '') + ` · ${shortAddr(profile.address)}`;
        box.classList.add(profile.addressVerified ? 'zm-ok' : 'zm-warn');
      } catch (e) {
        if (seq !== zmSeq) return;
        box.textContent = e.message;
        box.classList.add('zm-bad');
      }
    }, 450);
  }

  // ---------- protected pseudonyms
  // Each pseudonym gets its own Ed25519 key, made and kept in this browser (localStorage). The first signed post
  // binds the name to the key on the server; after that only this key can post under the name. Separate keys per
  // name, so the server cannot link two pseudonyms of the same person by their key.
  const PK_STORE = 'cb_pseudonym_keys';
  const pkName = (name) => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  const pkAll = () => { try { return JSON.parse(localStorage.getItem(PK_STORE) || '{}'); } catch { return {}; } };
  const pkSave = (all) => localStorage.setItem(PK_STORE, JSON.stringify(all));
  const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function sha256hex(s) {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function keyFp(x) {
    const raw = Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
    const h = await crypto.subtle.digest('SHA-256', raw);
    return [...new Uint8Array(h)].slice(0, 4).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  async function signPseudonym(payload) {
    const k = pkName(payload.pseudonym);
    if (!k || !crypto.subtle) return;
    try {
      const all = pkAll();
      if (!all[k]) {
        const kp = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
        all[k] = await crypto.subtle.exportKey('jwk', kp.privateKey);
        pkSave(all);
      }
      const priv = await crypto.subtle.importKey('jwk', all[k], { name: 'Ed25519' }, false, ['sign']);
      const ts = Date.now();
      const msg = JSON.stringify(['campus-board-pseudonym-v1', payload.pseudonym, ts, await sha256hex(payload.body),
        payload.parentId ?? null, payload.board ?? null]);
      const sig = await crypto.subtle.sign({ name: 'Ed25519' }, priv, new TextEncoder().encode(msg));
      payload.pseudonymKey = { publicKey: all[k].x, signature: b64url(sig), ts };
    } catch { /* this browser has no Ed25519: the post goes out unprotected, as before */ }
    renderKeyStatus();
  }
  async function renderKeyStatus() {
    const el = $('key-status');
    if (!el) return;
    const k = pkName($('pseudonym').value);
    const jwk = k && pkAll()[k];
    $('key-export').hidden = !jwk;
    el.textContent = jwk ? t('pk.have', { fp: await keyFp(jwk.x) }) : t('pk.none');
  }
  function exportKey() {
    const k = pkName($('pseudonym').value);
    const jwk = pkAll()[k];
    if (!jwk) return;
    const blob = new Blob([JSON.stringify({ format: 'campus-board-pseudonym-key-v1', pseudonym: k, key: jwk }, null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'campus-board-key-' + k.replace(/[^a-z0-9_-]+/gi, '_') + '.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importKey(file) {
    try {
      const j = JSON.parse(await file.text());
      if (j.format !== 'campus-board-pseudonym-key-v1' || !j.key?.d || !j.key?.x || !pkName(j.pseudonym)) throw new Error();
      await crypto.subtle.importKey('jwk', j.key, { name: 'Ed25519' }, false, ['sign']);
      const all = pkAll(); all[pkName(j.pseudonym)] = j.key; pkSave(all);
      $('pseudonym').value = j.pseudonym;
      flash(() => t('pk.imported', { name: j.pseudonym }), 'ok');
    } catch { flash(() => t('pk.importBad'), 'error'); }
    renderKeyStatus();
  }

  // ---------- compose
  async function publish() {
    $('compose-error').textContent = '';
    const payload = { body: $('body').value, identity: identity(), website: $('website').value, board: composeBoard, verifiedOnly: $('verified-only').checked };
    if (payload.identity === 'pseudonym') {
      payload.pseudonym = $('pseudonym').value;
      payload.tipAddress = $('tip-address').value.trim();
      if (payload.tipAddress && !zcashMeName(payload.tipAddress)) {
        const info = await Z.inspectAddress(payload.tipAddress);
        if (!info.valid) { $('compose-error').textContent = t('err.tipAddress', { reason: info.reason }); return; }
        if (!info.shielded) { $('compose-error').textContent = t('err.tipShielded'); return; }
      }
      await signPseudonym(payload);
    }
    $('publish').disabled = true;
    try {
      const { post } = await api('/api/posts', { method: 'POST', body: JSON.stringify(payload) });
      $('body').value = '';
      $('count').textContent = '0';
      $('verified-only').checked = false;
      // Show the new post where it lives (and refresh the board counters).
      if (currentBoard && currentBoard !== post.board) currentBoard = post.board;
      await loadFeed();
      // The new post pops in; a verified-only thread gets its lock tag stamped on.
      const li = document.querySelector(`.feed > .post[data-id="${post.id}"]`);
      if (li) {
        li.classList.add(post.verifiedOnly ? 'stamp-in' : 'pop-in');
        li.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (e) {
      $('compose-error').textContent = e.message;
    } finally {
      onIdentityChange();
    }
  }

  // Re-draw everything built in JS when the language changes.
  function onLangChange() {
    renderLangSwitch();
    renderBoardPick();
    renderAccount();
    onIdentityChange();
    renderTipTitle();
    if (tipPost && $('tip-dialog').open) {
      renderTipNotes(tipPost);
      $('tip-amount-label').textContent = t(tipCur === 'kzt' ? 'tip.amountKzt' : 'tip.amount');
    }
    if (tipPost) updateTip();
    if (sealInfo && $('seal-dialog').open) renderSeal();
    $('compose-error').textContent = '';
    if (typeof flashMsg === 'function') $('flash').textContent = flashMsg();
    loadFeed();
  }

  // ---------- init
  async function init() {
    I.apply();
    renderLangSwitch();
    I.onChange(onLangChange);
    renderBoardPick();

    const params = new URLSearchParams(location.search);
    if (params.get('error')) flash(I.serverError(params.get('error')), 'error');
    if (params.get('signedin')) flash(() => t('account.signedIn'), 'ok');
    if (params.toString()) history.replaceState(null, '', '/');

    try { me = await api('/api/me'); } catch { /* keep defaults */ }
    // Came back from signing in via a verified-only thread: reopen its reply form.
    const replyAfter = Number(sessionStorage.getItem('cb_reply_after_login'));
    sessionStorage.removeItem('cb_reply_after_login');
    if (replyAfter && me.user) drafts.set(replyAfter, { open: true, text: '', identity: 'zcashme', nick: '' });
    renderAccount();
    if (params.get('signedin')) document.querySelector('input[value="zcashme"]').checked = true;
    onIdentityChange();

    document.querySelectorAll('input[name="identity"]').forEach((r) => r.addEventListener('change', onIdentityChange));
    $('body').addEventListener('input', () => { $('count').textContent = $('body').value.length; });
    $('tip-address').addEventListener('input', onTipAddressInput);
    $('publish').addEventListener('click', publish);
    $('pseudonym').addEventListener('input', renderKeyStatus);
    $('key-export').addEventListener('click', exportKey);
    $('key-import').addEventListener('change', (e) => { if (e.target.files[0]) importKey(e.target.files[0]); e.target.value = ''; });
    $('refresh').addEventListener('click', () => loadFeed());
    $('tip-amount').addEventListener('input', updateTip);
    $('msg-text').addEventListener('input', updateTip);
    $('msg-reply').addEventListener('input', updateTip);
    $('seal-try').addEventListener('input', checkSealText);
    document.querySelectorAll('.cur').forEach((b) => b.addEventListener('click', () => setTipCurrency(b.dataset.cur)));
    $('seal-save').addEventListener('click', saveSeal);
    await loadFeed();
    if (replyAfter && me.user) {
      const li = document.querySelector(`.feed > .post[data-id="${replyAfter}"]`);
      if (li) { li.scrollIntoView({ block: 'center' }); li.querySelector('.reply-body').focus({ preventScroll: true }); }
    }
    setInterval(() => loadFeed(true), 30000);
  }

  init();
})();
