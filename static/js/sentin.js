// Sent in: every trial-run result volunteers have sent, newest first, with reviewer buttons for readers.
(function () {
  var root = document.getElementById('sentin');
  if (!root) return;
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };
  var KIND = { egypt: 'Egyptian sentence', tablet: 'Sumerian tablet', cape: 'Cape letter page', latin: 'Latin inscription', batch: 'Batch', other: 'Other' };
  var RUN = { egypt: '/run/egypt/', tablet: '/run/tablet/', cape: '/run/cape/', latin: '/run/latin/' };
  var BADGE = { unverified: 'Submitted, unverified', right: 'Checked: right', close: 'Checked: close', wrong: 'Checked: wrong', hidden: 'Hidden' };
  // Reviewer keys live for this browser session unless the reviewer asks to be remembered on this device.
  var keyStore = {
    get: function () { try { return sessionStorage.getItem('uh-reviewer-key') || localStorage.getItem('uh-reviewer-key'); } catch (e) { return null; } },
    set: function (v, remember) { try { sessionStorage.removeItem('uh-reviewer-key'); localStorage.removeItem('uh-reviewer-key'); if (v) (remember ? localStorage : sessionStorage).setItem('uh-reviewer-key', v); } catch (e) {} }
  };
  var key = keyStore.get(), reviewer = null, filter = '', oldest = null;
  var list = root.querySelector('.s-list'), more = root.querySelector('.s-more'), counts = root.querySelector('.s-counts'), rev = root.querySelector('.s-rev');

  function when(iso) { try { return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso; } }
  function long(t, n) { t = String(t || ''); return t.length <= n ? '<p class="s-text">' + esc(t) + '</p>' : '<details class="s-long"><summary><span class="s-text">' + esc(t.slice(0, n)) + '…</span> <span class="s-open">Read all ' + t.length.toLocaleString() + ' characters</span></summary><p class="s-text">' + esc(t) + '</p></details>'; }

  function card(s) {
    var h = '<article class="s-card s-' + esc(s.status) + '" id="s' + s.id + '">'
      + '<header><span class="badge s-badge">' + esc(BADGE[s.status] || s.status) + '</span> <h2 class="s-title">#' + s.id + ' · ' + esc(KIND[s.kind] || s.kind) + ' ' + esc(s.item) + '</h2>'
      + (RUN[s.kind] ? '' : '') + '<span class="meta"> · ' + esc(when(s.created_at)) + (s.app ? ' · ' + esc(s.app) : '') + (s.name ? ' · sent by ' + esc(s.name) : '') + '</span></header>'
      + (s.verdict ? '<p class="meta">Reported by the sender: ' + esc(s.verdict) + '. Names and apps are as the sender gave them.</p>' : '')
      + '<h3>What the AI said</h3>' + long(s.answer, 600)
      + (s.note ? '<h3>Added by the sender</h3>' + long(s.note, 400) : '')
      + (s.reviewer ? '<p class="s-review"><b>' + esc(BADGE[s.status]) + '</b>, by ' + esc(s.reviewer) + (s.review_note ? ': ' + esc(s.review_note) : '.') + '</p>' : '')
      + (s.reviewed_at ? '<p class="meta"><button type="button" class="linklike s-hist" data-id="' + s.id + '" aria-expanded="false" aria-controls="h' + s.id + '">Review history</button></p><div class="s-histlist" id="h' + s.id + '" hidden></div>' : '');
    if (reviewer) h += '<div class="s-tools" data-id="' + s.id + '"><input class="s-rnote" aria-label="Note for the record on #' + s.id + ' (optional)" placeholder="Note for the record (optional)" value="' + esc(s.review_note || '') + '">'
      + ['right', 'close', 'wrong', 'unverified', 'hidden'].map(function (st) { return '<button type="button" class="btn btn-quiet s-mark" data-status="' + st + '" aria-label="Mark #' + s.id + ' ' + { right: 'right', close: 'close', wrong: 'wrong', unverified: 'unverified again', hidden: 'hidden' }[st] + '">' + { right: 'Right', close: 'Close', wrong: 'Wrong', unverified: 'Reset', hidden: 'Hide' }[st] + '</button>'; }).join('') + '<span class="meta s-msg"></span></div>';
    return h + '</article>';
  }

  function load(append) {
    var q = '/api/submissions?limit=30' + (filter ? '&kind=' + encodeURIComponent(filter) : '') + (append && oldest ? '&before=' + oldest : '') + (reviewer ? '&all=1' : '');
    more.hidden = true;
    fetch(q, { headers: key ? { 'x-reviewer-key': key } : {} }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) throw new Error(d.error);
      var rows = d.submissions;
      if (!append) list.innerHTML = rows.length ? '' : '<p class="s-empty">Nothing here yet. <a href="/run/">Be the first: run one now</a>.</p>';
      list.insertAdjacentHTML('beforeend', rows.map(card).join(''));
      if (rows.length) oldest = rows[rows.length - 1].id;
      more.hidden = rows.length < 30;
      var c = d.counts || {}, total = 0; for (var k in c) total += c[k];
      counts.textContent = total ? total.toLocaleString() + ' sent in so far. ' + (c.right || 0) + ' checked right, ' + (c.close || 0) + ' close, ' + (c.wrong || 0) + ' wrong, ' + (c.unverified || 0) + ' waiting for a reader.' : '';
      if (!append && location.hash) { var el = document.querySelector(location.hash); if (el) { el.classList.add('s-hl'); el.scrollIntoView(); } }
    }).catch(function () { list.innerHTML = '<p class="s-empty">The list didn\'t load. Reload the page to try again.</p>'; });
  }

  function setRev() {
    rev.innerHTML = reviewer
      ? '<p>Reviewing as <b>' + esc(reviewer.name) + '</b>' + (reviewer.role === 'editor' ? ' (editor)' : reviewer.field ? ' (' + esc(reviewer.field) + ')' : '') + '. Your marks are public, carry your name, and are kept in a permanent history. Hidden items are shown to you only. <button type="button" class="btn btn-quiet s-out">Stop reviewing on this device</button></p>'
      : '<details><summary>I\'m a reader with a reviewer key</summary><form class="s-keyform"><label>Reviewer key <input class="s-key" type="password" autocomplete="off"></label> <label class="meta"><input type="checkbox" class="s-remember"> Remember on this device</label> <button class="btn btn-quiet">Start reviewing</button> <span class="meta s-keymsg" role="status"></span></form><p class="meta">Want to review? <a href="/specialists/">Here\'s how to become a reader</a>.</p></details>';
  }

  function checkKey(k, done) {
    fetch('/api/whoami', { headers: { 'x-reviewer-key': k } }).then(function (r) { return r.json(); }).then(function (d) {
      var rem = root.querySelector('.s-remember');
      if (d.ok) { key = k; reviewer = d.reviewer; keyStore.set(k, rem ? rem.checked : !!localStorage.getItem('uh-reviewer-key')); } else { reviewer = null; }
      done(d.ok);
    }).catch(function () { done(false); });
  }

  root.addEventListener('submit', function (e) {
    if (!e.target.closest('.s-keyform')) return;
    e.preventDefault();
    var k = root.querySelector('.s-key').value.trim(), m = root.querySelector('.s-keymsg');
    m.textContent = 'Checking…';
    checkKey(k, function (ok) { if (ok) { setRev(); load(false); } else m.textContent = 'That key isn\'t recognised.'; });
  });
  root.addEventListener('click', function (e) {
    var b = e.target.closest('.s-mark');
    if (b) {
      var tools = b.closest('.s-tools'), msg = tools.querySelector('.s-msg');
      msg.textContent = 'Saving…';
      fetch('/api/review', { method: 'POST', headers: { 'content-type': 'application/json', 'x-reviewer-key': key }, body: JSON.stringify({ id: tools.dataset.id, status: b.dataset.status, note: tools.querySelector('.s-rnote').value }) })
        .then(function (r) { return r.json(); }).then(function (d) {
          if (!d.ok) throw new Error(d.error);
          return fetch('/api/submissions?all=1&limit=1&before=' + (Number(d.id) + 1), { headers: { 'x-reviewer-key': key } }).then(function (r) { return r.json(); });
        }).then(function (d) {
          var s = d.submissions[0], art = document.getElementById('s' + s.id);
          art.outerHTML = card(s);
          var again = document.getElementById('s' + s.id).querySelector('.s-mark[data-status="' + s.status + '"]') || document.getElementById('s' + s.id).querySelector('.s-title');
          if (again) { if (!again.matches('button')) again.setAttribute('tabindex', '-1'); again.focus(); }
        }).catch(function (err) { msg.textContent = err.message || 'Didn\'t save. Try again.'; });
    }
    if (e.target.closest('.s-out')) { keyStore.set(''); key = null; reviewer = null; setRev(); load(false); }
    var hb = e.target.closest('.s-hist');
    if (hb) {
      var box = hb.closest('.s-card').querySelector('.s-histlist');
      if (!box.hidden) { box.hidden = true; hb.setAttribute('aria-expanded', 'false'); return; }
      fetch('/api/submissions/' + hb.dataset.id + '/history').then(function (r) { return r.json(); }).then(function (d) {
        box.innerHTML = d.events && d.events.length ? '<ol class="s-events">' + d.events.map(function (x) { return '<li>' + esc(when(x.at)) + ': ' + esc(x.reviewer) + ' (' + esc(x.role === 'editor' ? 'editor' : (x.field || 'reviewer')) + ') changed ' + esc(BADGE[x.prev_status] || x.prev_status) + ' to <b>' + esc(BADGE[x.new_status] || x.new_status) + '</b>' + (x.note ? ': ' + esc(x.note) : '') + ' <span class="meta">text ' + esc(x.text_fingerprint) + '</span></li>'; }).join('') + '</ol>' : '<p class="meta">No recorded judgments yet. Marks made before 4 December 2026 were not logged.</p>';
        box.hidden = false; hb.setAttribute('aria-expanded', 'true');
      });
    }
    if (e.target.closest('.s-more')) load(true);
    var f = e.target.closest('.s-filter');
    if (f) { filter = f.dataset.kind; root.querySelectorAll('.s-filter').forEach(function (x) { x.setAttribute('aria-pressed', x === f ? 'true' : 'false'); }); oldest = null; load(false); }
  });

  if (key) checkKey(key, function () { setRev(); load(false); }); else { setRev(); load(false); }
})();
