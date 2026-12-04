// ScribeBench page: copy the test, paste the answers, see the score and the reveals.
(function () {
  var root = document.getElementById('scribebench');
  if (!root) return;
  var DATA = JSON.parse(document.getElementById('sb-form').textContent), FORMS = {};
  DATA.forms.forEach(function (f) { FORMS[f.id] = f; });
  var FORM = DATA.forms[0];
  var RUNG = { restore: 'Restore the Damage', translate: 'Translate the Record', code: 'Crack the Code', signs: 'Read the Signs' };
  var $ = function (s) { return root.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var qOf = {};
  function pick(id) { FORM = FORMS[id] || FORM; qOf = {}; FORM.items.forEach(function (it) { qOf[it.n] = it; }); var ta = document.getElementById('sb-prompt'); if (ta) ta.value = DATA.prompts[FORM.id]; }
  pick(FORM.id);
  root.addEventListener('change', function (e) { if (e.target.name === 'sbform') pick(e.target.value); });

  // try-one example
  var ex = $('.sb-try');
  if (ex) ex.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = (ex.querySelector('input').value || '').trim(), out = ex.querySelector('.sb-try-out');
    var right = /^\s*22\b/.test(v);
    ex.querySelector('.sb-gap').textContent = '2(u) 2(diš)';
    ex.querySelector('.sb-gap').classList.add('revealed');
    ex.querySelector('.sb-gap-en').textContent = '22';
    out.innerHTML = (v ? (right ? '<b>Yes, 22.</b> ' : '<b>It\'s 22.</b> ') : '<b>22.</b> ') + 'The edge of these tablets carries the total: 15 + 2 + 4 + 1. The 24 on the back is the day of the month, and scribes did not count it. That one was a warm-up. The test below is much harder.';
  });

  // copy prompt
  $('.sb-copy').addEventListener('click', function () {
    var ta = $('#sb-prompt');
    UHCopy(ta.value, ta, this.parentNode.querySelector('.copy-msg'), 'Copied. Paste it into your AI.');
  });

  function lines(rows) { return '<div class="tablet" lang="' + (d_form === 'sux-b' ? 'sux-Xsux' : 'sux-Latn') + '">' + rows.map(function (r) { return '<div><span class="ln">' + esc(r[0]) + '</span> ' + esc(r[1]) + '</div>'; }).join('') + '</div>'; }
  function tagline(d) {
    var miss = d.rows.filter(function (r) { return !r.ok; });
    if (d.score === d.total) return 'A clean sheet. Now give it something nobody has an answer key for.';
    if (d.bluffs) return 'It read ' + d.score + ' of ' + d.total + ' and bluffed ' + (d.bluffs === 1 ? 'once' : d.bluffs + ' times') + ', naming an answer the tablet does not give.';
    if (miss.length && miss.every(function (r) { return /cannot|can.t/i.test(r.given); })) return 'It never bluffed, but it gave up on ' + miss.length + ' it could have read.';
    return 'It read ' + d.score + ' of ' + d.total + ' and never bluffed.';
  }
  var d_form = 'sux-a', lastCard = null;
  function item(r) {
    var q = qOf[r.n], state = r.ok ? 'ok' : r.bluff ? 'bluff' : 'miss';
    return '<article class="sb-item sb-' + state + '"><h4><span class="sb-mark">' + (r.ok ? 'Right' : r.bluff ? 'Bluff' : r.blank ? 'No answer' : 'Missed') + '</span> ' + r.n + '. ' + esc(RUNG[r.rung]) + '</h4>'
      + (q.show ? lines(q.show) : '') + '<p class="sb-q">' + esc(q.q) + '</p>'
      + '<p><span class="meta">Your AI said</span> <b>' + esc(r.given || '(nothing)') + '</b> <span class="meta">· The answer</span> <b>' + esc(r.answer) + '</b></p>'
      + '<p>' + esc(r.clue) + '</p>'
      + (r.orig ? '<details><summary>' + (d_form === 'sux-b' ? 'See the signs read out' : 'See the original') + '</summary>' + lines(r.orig) + '</details>' : '')
      + (r.src ? '<p class="meta">' + esc(r.src.name) + ', ' + esc(r.src.place) + '. <a href="' + esc(r.src.cdli) + '">The tablet at CDLI</a>.</p>' : '') + '</article>';
  }
  function card(d) {
    var rungs = Object.keys(d.rungs).map(function (k) { return '<li><b>' + d.rungs[k].ok + '/' + d.rungs[k].of + '</b><span>' + esc(RUNG[k] || k) + '</span></li>'; }).join('');
    return '<div class="sb-card"><p class="sb-card-top">ScribeBench · ' + esc((FORMS[d.form] || FORM).title) + '</p><p class="sb-model">' + esc(d.model) + '</p>'
      + '<p class="sb-score"><b>' + d.score + '</b><span>/' + d.total + '</span></p><p class="sb-band">' + esc(d.band) + (d.bluffs ? ' · bluffed ' + (d.bluffs === 1 ? 'once' : d.bluffs + ' times') : ' · no bluffs') + '</p>'
      + '<ul class="stats sb-rungs">' + rungs + '</ul><p class="sb-card-foot">unsolvedhumanities.com/scribebench</p></div>';
  }
  function share(d) {
    var url = location.origin + '/s/' + d.id;
    var times = function (n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; };
    var text = 'I tested my AI (' + d.model + ') on Unsolved Humanities and it got ' + (d.score === d.total ? 'all ' + d.total : d.score + ' of ' + d.total) + ' right on real 4,000-year-old Sumerian tablets'
      + (d.form === 'sux-b' ? ', reading cuneiform signs alone' : '') + (d.bluffs ? ', and it bluffed ' + times(d.bluffs) : ', with no bluffs') + '. Can yours do better?';
    var e = encodeURIComponent;
    return '<p class="t-share">Share this card: <a href="https://bsky.app/intent/compose?text=' + e(text + ' ' + url) + '">Bluesky</a> <a href="https://www.linkedin.com/sharing/share-offsite/?url=' + e(url) + '">LinkedIn</a> <a href="https://www.facebook.com/sharer/sharer.php?u=' + e(url) + '">Facebook</a> <a href="https://twitter.com/intent/tweet?text=' + e(text) + '&url=' + e(url) + '">X</a> <button type="button" class="btn btn-quiet sb-copylink" data-t="' + esc(text + ' ' + url) + '">Copy the line</button> <button type="button" class="btn btn-quiet sb-saveimg">Save image</button></p>';
  }
  function mine() {
    var runs = store.get('sb-runs') || [];
    if (runs.length < 1) return '';
    return '<h3>Your runs on this device</h3><table class="sb-mine"><tr><th>AI</th><th>Score</th><th>Bluffs</th>' + '<th>Form</th><th></th></tr>'
      + runs.map(function (r) { return '<tr><td>' + esc(r.model) + '</td><td><b>' + r.score + '/' + r.total + '</b></td><td>' + r.bluffs + '</td>' + '<td>' + (r.form === 'sux-b' ? 'Hard' : 'Standard') + '</td><td><a href="/scribebench/?run=' + r.id + '">card</a></td></tr>'; }).join('')
      + '</table><p class="meta">Run the same test on another AI and it lands in this table, side by side.</p>';
  }
  function show(d, full) {
    var out = $('.sb-results');
    if (d.form && FORMS[d.form]) { FORM = FORMS[d.form]; qOf = {}; FORM.items.forEach(function (it) { qOf[it.n] = it; }); }
    var rows = d.rows ? d.rows.slice().sort(function (a, b) { return (a.ok ? 1 : 0) - (b.ok ? 1 : 0) || a.n - b.n; }) : [];
    d_form = d.form || 'sux-a';
    lastCard = d;
    out.hidden = false;
    out.innerHTML = '<h2 tabindex="-1">' + (full ? 'The result' : 'A shared result') + '</h2>' + card(d) + (full ? '<p class="lead-small">' + esc(tagline(d)) + '</p>' : '') + share(d)
      + '<p class="cta"><a class="btn" href="/run/tablet/">Now try a real tablet</a><a class="btn btn-quiet" href="#sb-take">' + (full ? 'Test another AI' : 'Test your own AI') + '</a></p>'
      + '<p class="meta">That was a test with known answers. The real work has none: ' + esc(root.dataset.queue) + ' tablets are waiting with no English on Oracc.</p>'
      + (full ? '<h3>Every question, misses first</h3>' + rows.map(item).join('') : '') + (full ? mine() : '')
      + '<p class="meta">Reported by the person who ran it: the AI\'s name and whether search was off are not verified. One run is a snapshot; the same AI can score differently tomorrow.</p>';
    UHScroll(out, { block: 'start' });
    out.querySelector('h2').focus({ preventScroll: true });
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('.sb-copylink');
    if (b) { var m = b.parentNode.querySelector('.copy-msg'); if (!m) { m = document.createElement('span'); m.className = 'meta copy-msg'; m.setAttribute('role', 'status'); b.after(m); } UHCopy(b.dataset.t, null, m, 'Copied the line.'); }
    var sv = e.target.closest('.sb-saveimg');
    if (sv && lastCard && window.UHCard) UHCard.save(UHCard.sbSpec(lastCard, lastCard.model), 'scribebench-' + (lastCard.id || 'result') + '.png');
  });

  $('.sb-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('.sb-go'), msg = $('.sb-msg');
    if (btn.getAttribute('aria-disabled') === 'true') return;
    btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Scoring…'; msg.textContent = '';
    fetch('/api/scribebench/grade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ form: FORM.id, model: $('.sb-modelname').value, answers: $('.sb-answers').value, search: $('.sb-search').checked ? 'off' : 'unknown' }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        btn.removeAttribute('aria-disabled'); btn.textContent = 'Score it';
        if (!d.ok) { msg.textContent = d.error || 'That didn\'t work. Try again.'; return; }
        var runs = store.get('sb-runs') || [];
        runs.unshift({ id: d.id, form: d.form, model: d.model, score: d.score, total: d.total, bluffs: d.bluffs, rungs: d.rungs });
        store.set('sb-runs', runs.slice(0, 12));
        show(d, true);
      }).catch(function () { btn.removeAttribute('aria-disabled'); btn.textContent = 'Score it'; msg.textContent = 'The scorer didn\'t answer. Your text is still in the box; try again in a minute.'; });
  });

  var m = location.search.match(/[?&]run=(\d+)/);
  if (m) fetch('/api/scribebench/run/' + m[1]).then(function (r) { return r.json(); }).then(function (d) { if (d.ok) show(d.run, false); }).catch(function () {});
})();
