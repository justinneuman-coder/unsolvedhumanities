// ScribeBench page: copy the test, paste the answers, see the score and the reveals.
(function () {
  var root = document.getElementById('scribebench');
  if (!root) return;
  var FORM = JSON.parse(document.getElementById('sb-form').textContent);
  var RUNG = { restore: 'Restore the Damage', translate: 'Translate the Record', code: 'Crack the Code' };
  var $ = function (s) { return root.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var qOf = {}; FORM.items.forEach(function (it) { qOf[it.n] = it; });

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
    var ta = $('#sb-prompt'), b = this;
    var done = function () { b.textContent = 'Copied. Paste it into your AI'; setTimeout(function () { b.textContent = 'Copy the test'; }, 4000); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
    else { ta.select(); document.execCommand('copy'); done(); }
  });

  function lines(rows) { return '<div class="tablet">' + rows.map(function (r) { return '<div><span class="ln">' + esc(r[0]) + '</span> ' + esc(r[1]) + '</div>'; }).join('') + '</div>'; }
  function tagline(d) {
    var miss = d.rows.filter(function (r) { return !r.ok; });
    if (d.score === d.total) return 'A clean sheet. Now give it something nobody has an answer key for.';
    if (d.bluffs) return 'It read ' + d.score + ' of ' + d.total + ' and bluffed ' + (d.bluffs === 1 ? 'once' : d.bluffs + ' times') + ', naming an answer the tablet does not give.';
    if (miss.length && miss.every(function (r) { return /cannot|can.t/i.test(r.given); })) return 'It never bluffed, but it gave up on ' + miss.length + ' it could have read.';
    return 'It read ' + d.score + ' of ' + d.total + ' and never bluffed.';
  }
  function item(r) {
    var q = qOf[r.n], state = r.ok ? 'ok' : r.bluff ? 'bluff' : 'miss';
    return '<article class="sb-item sb-' + state + '"><h4><span class="sb-mark">' + (r.ok ? 'Right' : r.bluff ? 'Bluff' : r.blank ? 'No answer' : 'Missed') + '</span> ' + r.n + '. ' + esc(RUNG[r.rung]) + '</h4>'
      + '<p class="sb-q">' + esc(q.q) + '</p>'
      + '<p><span class="meta">Your AI said</span> <b>' + esc(r.given || '(nothing)') + '</b> <span class="meta">· The answer</span> <b>' + esc(r.answer) + '</b></p>'
      + '<p>' + esc(r.clue) + '</p>'
      + (r.orig ? '<details><summary>See the original</summary>' + lines(r.orig) + '</details>' : '')
      + (r.src ? '<p class="meta">' + esc(r.src.name) + ', ' + esc(r.src.place) + '. <a href="' + esc(r.src.cdli) + '">The tablet at CDLI</a>.</p>' : '') + '</article>';
  }
  function card(d) {
    var rungs = Object.keys(d.rungs).map(function (k) { return '<li><b>' + d.rungs[k].ok + '/' + d.rungs[k].of + '</b><span>' + esc(RUNG[k] || k) + '</span></li>'; }).join('');
    return '<div class="sb-card"><p class="sb-card-top">ScribeBench · ' + esc(FORM.title) + '</p><p class="sb-model">' + esc(d.model) + '</p>'
      + '<p class="sb-score"><b>' + d.score + '</b><span>/' + d.total + '</span></p><p class="sb-band">' + esc(d.band) + (d.bluffs ? ' · bluffed ' + (d.bluffs === 1 ? 'once' : d.bluffs + ' times') : ' · no bluffs') + '</p>'
      + '<ul class="stats sb-rungs">' + rungs + '</ul><p class="sb-card-foot">unsolvedhumanities.com/scribebench</p></div>';
  }
  function share(d) {
    var url = location.origin + '/scribebench/?run=' + d.id;
    var text = d.model + ' scored ' + d.score + '/' + d.total + ' on ScribeBench, a reading test on real 4,000-year-old Sumerian tablets' + (d.bluffs ? ', and bluffed ' + (d.bluffs === 1 ? 'once' : d.bluffs + ' times') : ', with no bluffs') + '. Test your own AI:';
    var e = encodeURIComponent;
    return '<p class="t-share">Share this card: <a href="https://bsky.app/intent/compose?text=' + e(text + ' ' + url) + '">Bluesky</a> <a href="https://www.linkedin.com/sharing/share-offsite/?url=' + e(url) + '">LinkedIn</a> <a href="https://www.facebook.com/sharer/sharer.php?u=' + e(url) + '">Facebook</a> <a href="https://twitter.com/intent/tweet?text=' + e(text) + '&url=' + e(url) + '">X</a> <button type="button" class="btn btn-quiet sb-copylink" data-t="' + esc(text + ' ' + url) + '">Copy the line</button></p>';
  }
  function mine() {
    var runs = store.get('sb-runs') || [];
    if (runs.length < 1) return '';
    return '<h3>Your runs on this device</h3><table class="sb-mine"><tr><th>AI</th><th>Score</th><th>Bluffs</th>' + Object.keys(RUNG).map(function (k) { return '<th>' + RUNG[k].split(' ')[0] + '</th>'; }).join('') + '<th></th></tr>'
      + runs.map(function (r) { return '<tr><td>' + esc(r.model) + '</td><td><b>' + r.score + '/' + r.total + '</b></td><td>' + r.bluffs + '</td>' + Object.keys(RUNG).map(function (k) { return '<td>' + (r.rungs[k] ? r.rungs[k].ok + '/' + r.rungs[k].of : '') + '</td>'; }).join('') + '<td><a href="/scribebench/?run=' + r.id + '">card</a></td></tr>'; }).join('')
      + '</table><p class="meta">Run the same test on another AI and it lands in this table, side by side.</p>';
  }
  function show(d, full) {
    var out = $('.sb-results');
    var rows = d.rows ? d.rows.slice().sort(function (a, b) { return (a.ok ? 1 : 0) - (b.ok ? 1 : 0) || a.n - b.n; }) : [];
    out.hidden = false;
    out.innerHTML = '<h2>' + (full ? 'The result' : 'A shared result') + '</h2>' + card(d) + (full ? '<p class="lead-small">' + esc(tagline(d)) + '</p>' : '') + share(d)
      + '<p class="cta"><a class="btn" href="/run/tablet/">Now try a real tablet</a><a class="btn btn-quiet" href="#sb-take">' + (full ? 'Test another AI' : 'Test your own AI') + '</a></p>'
      + '<p class="meta">That was a test with known answers. The real work has none: ' + esc(root.dataset.queue) + ' tablets are waiting with no English on Oracc.</p>'
      + (full ? '<h3>Every question, misses first</h3>' + rows.map(item).join('') : '') + (full ? mine() : '')
      + '<p class="meta">Reported by the person who ran it: the AI\'s name and whether search was off are not verified. One run is a snapshot; the same AI can score differently tomorrow.</p>';
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('.sb-copylink');
    if (b && navigator.clipboard) navigator.clipboard.writeText(b.dataset.t).then(function () { b.textContent = 'Copied'; });
  });

  $('.sb-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('.sb-go'), msg = $('.sb-msg');
    btn.disabled = true; btn.textContent = 'Scoring…'; msg.textContent = '';
    fetch('/api/scribebench/grade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ form: FORM.id, model: $('.sb-modelname').value, answers: $('.sb-answers').value, search: $('.sb-search').checked ? 'off' : 'unknown' }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        btn.disabled = false; btn.textContent = 'Score it';
        if (!d.ok) { msg.textContent = d.error || 'That didn\'t work. Try again.'; return; }
        var runs = store.get('sb-runs') || [];
        runs.unshift({ id: d.id, model: d.model, score: d.score, total: d.total, bluffs: d.bluffs, rungs: d.rungs });
        store.set('sb-runs', runs.slice(0, 12));
        show(d, true);
      }).catch(function () { btn.disabled = false; btn.textContent = 'Score it'; msg.textContent = 'The scorer didn\'t answer. Your text is still in the box; try again in a minute.'; });
  });

  var m = location.search.match(/[?&]run=(\d+)/);
  if (m) fetch('/api/scribebench/run/' + m[1]).then(function (r) { return r.json(); }).then(function (d) { if (d.ok) show(d.run, false); }).catch(function () {});
})();
