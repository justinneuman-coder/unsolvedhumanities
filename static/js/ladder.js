// ScribeBench Ladder: hidden-word puzzles on real Sumerian lines.
// Give a puzzle to your AI, or solve it yourself. The browser checks your clues as you go;
// the answer key stays on our server and is shown after you submit.
(function () {
  var root = document.getElementById('ladder');
  if (!root) return;
  var RUNGS = JSON.parse(root.getAttribute('data-rungs'));
  var $ = function (s) { return root.querySelector(s); };
  var $$ = function (s) { return [].slice.call(root.querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var pools = {}, P = null, N = RUNGS[2], mode = 'ai';

  function words(n) { return n + ' hidden words'; }
  function orList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1]; }
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  function promptFor(p) {
    var out = [
      'SCRIBEBENCH LADDER, puzzle ' + p.id + ' (' + words(p.codes.length) + ')',
      '',
      'Below are real lines from Sumerian tablets of the Ur III period (about 2100 to 2000 BC), in the standard scholarly transliteration. In each line, some Sumerian nouns have been replaced by codes (' + p.codes[0] + ', ' + p.codes[1] + ' and so on).',
      '',
      'Each code stands for one Sumerian word. Its English meaning is one of these ' + p.codes.length + ', and each meaning belongs to exactly one code:',
      p.choices.join(', '),
      '',
      'Each clue gives a line, the codes in it, and a shortlist of meanings. The number says EXACTLY how many of that line\'s codes have a meaning on the shortlist. A code that appears twice in a line counts once. The shortlist can include meanings that belong to none of the line\'s codes.',
      '',
      'There is exactly one way to match every code to a meaning that fits all the clues. Find it.',
      '',
      'CLUES'
    ];
    p.clues.forEach(function (c, i) {
      out.push((i + 1) + '. Line: ' + c.t);
      out.push('   Exactly ' + c.k + ' of ' + andList(c.c) + ' ' + (c.k === 1 || c.c.length === 1 ? 'means' : 'mean') + ' ' + orList(c.g) + '.');
    });
    out.push('', 'ANSWER FORMAT', 'Reply with one line per code and nothing else, like:', p.codes[0] + ': ' + p.choices[0], p.codes[1] + ': ' + p.choices[1], 'If you can\'t work out a code, write ' + p.codes[0] + ': ?');
    return out.join('\n');
  }

  function loadPool(n) {
    if (pools[n]) return Promise.resolve(pools[n]);
    return fetch('/ladder/pool-' + n + '.json').then(function (r) { if (!r.ok) throw new Error('pool'); return r.json(); }).then(function (d) { pools[n] = d.puzzles; return d.puzzles; });
  }
  function choose(n, wantId) {
    return loadPool(n).then(function (list) {
      var seen = store.get('ladder-seen') || [];
      var p = wantId && list.filter(function (x) { return x.id === wantId; })[0];
      if (!p) {
        var fresh = list.filter(function (x) { return seen.indexOf(x.id) < 0; });
        var from = fresh.length ? fresh : list;
        p = from[Math.floor(Math.random() * from.length)];
      }
      if (seen.indexOf(p.id) < 0) { seen.push(p.id); store.set('ladder-seen', seen.slice(-400)); }
      return p;
    });
  }

  function setRung(n, wantId) {
    N = n;
    $$('.ld-rung').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-n') === n)); });
    $('.ld-results').hidden = true;
    $('.ld-play').classList.add('loading');
    return choose(n, wantId).then(function (p) {
      P = p;
      $('.ld-play').classList.remove('loading');
      $('.ld-pid').textContent = 'Puzzle ' + p.id + ', ' + words(p.codes.length);
      $('#ld-prompt').value = promptFor(p);
      $('.ld-answers').value = '';
      $('.ld-msg').textContent = '';
      renderSolver();
      var u = new URL(location.href); u.searchParams.set('n', n); u.searchParams.set('p', p.id); u.searchParams.delete('run');
      history.replaceState(null, '', u);
    }).catch(function () { $('.ld-play').classList.remove('loading'); $('.ld-pid').textContent = 'Could not load puzzles. Check your connection and try again.'; });
  }

  // ---------- solve it yourself ----------
  function picks() { var o = {}; $$('.ld-code select').forEach(function (s) { o[s.name] = s.value; }); return o; }
  function renderSolver() {
    var opts = '<option value="">choose</option>' + P.choices.slice().sort().map(function (g) { return '<option>' + esc(g) + '</option>'; }).join('');
    $('.ld-codes').innerHTML = P.codes.map(function (c) { return '<label class="ld-code"><span>' + c + '</span><select name="' + c + '">' + opts + '</select></label>'; }).join('');
    $('.ld-clues').innerHTML = P.clues.map(function (c, i) {
      return '<li class="ld-clue" data-i="' + i + '"><span class="ld-st"></span><span class="ld-line" lang="sux-Latn">' + esc(c.t).replace(/X\d{3}/g, function (x) { return '<b class="ld-x" data-x="' + x + '">' + x + '</b>'; }) + '</span>' +
        '<span class="ld-rule">Exactly <b>' + c.k + '</b> of ' + andList(c.c) + ' ' + (c.k === 1 || c.c.length === 1 ? 'means' : 'mean') + ' ' + esc(orList(c.g)) + '.</span></li>';
    }).join('');
    check();
  }
  function check() {
    if (!P) return;
    var a = picks(), used = {}, dup = {};
    Object.keys(a).forEach(function (c) { var g = a[c]; if (!g) return; if (used[g]) { dup[g] = 1; } used[g] = 1; });
    $$('.ld-code').forEach(function (l) { var s = l.querySelector('select'), d = !!dup[s.value]; l.classList.toggle('dup', d); s.setAttribute('aria-invalid', d ? 'true' : 'false'); l.querySelector('span').textContent = s.name + (d ? ' (used twice)' : ''); });
    var ok = 0, bad = 0;
    $$('.ld-clue').forEach(function (li) {
      var c = P.clues[+li.getAttribute('data-i')], have = 0, open = 0;
      c.c.forEach(function (x) { if (!a[x]) open++; else if (c.g.indexOf(a[x]) >= 0) have++; });
      var st = open ? (have <= c.k && c.k <= have + open ? 'open' : 'bad') : (have === c.k ? 'ok' : 'bad');
      li.className = 'ld-clue ' + st; if (st === 'ok') ok++; if (st === 'bad') bad++;
      li.querySelector('.ld-st').innerHTML = st === 'ok' ? '<span aria-hidden="true">✓</span><span class="vh">Fits. </span>' : st === 'bad' ? '<span aria-hidden="true">✗</span><span class="vh">Broken. </span>' : '<span aria-hidden="true">·</span><span class="vh">Open. </span>';
    });
    var filled = Object.keys(a).filter(function (c) { return a[c]; }).length;
    var solved = filled === P.codes.length && !Object.keys(dup).length && ok === P.clues.length;
    $('.ld-progress').textContent = filled + ' of ' + P.codes.length + ' words placed. ' + ok + ' of ' + P.clues.length + ' clues fit' + (bad ? ', ' + bad + ' broken' : '') + (Object.keys(dup).length ? '. Used twice: ' + Object.keys(dup).join(', ') : '') + '.';
    var btn = $('.ld-submit-human');
    btn.textContent = solved ? 'Every clue fits. Check it' : 'Show me the answers';
    btn.classList.toggle('ready', solved);
  }
  root.addEventListener('change', function (e) { if (e.target.closest('.ld-code')) check(); });
  root.addEventListener('focusin', function (e) { var sel = e.target.closest('.ld-code select'); $$('.ld-x').forEach(function (b) { b.classList.toggle('hl', !!sel && b.getAttribute('data-x') === sel.name); }); });
  root.addEventListener('mouseover', function (e) { var x = e.target.closest('.ld-x'); $$('.ld-x').forEach(function (b) { b.classList.toggle('hl', !!x && b.getAttribute('data-x') === x.getAttribute('data-x')); }); });

  // ---------- modes ----------
  function setMode(m) {
    mode = m;
    $$('.ld-tab').forEach(function (t) { t.setAttribute('aria-pressed', String(t.getAttribute('data-mode') === m)); });
    $('.ld-ai').hidden = m !== 'ai';
    $('.ld-human').hidden = m !== 'human';
  }
  $$('.ld-tab').forEach(function (t) { t.addEventListener('click', function () { setMode(t.getAttribute('data-mode')); }); });
  $$('.ld-rung').forEach(function (b) { b.addEventListener('click', function () { setRung(+b.getAttribute('data-n')); }); });
  $('.ld-new').addEventListener('click', function () { setRung(N); });

  $('.ld-copy').addEventListener('click', function () { UHCopy($('#ld-prompt').value, $('#ld-prompt'), $('.ld-copymsg'), 'Copied. Paste it into your AI.'); });

  function send(body, msgEl) {
    msgEl.textContent = 'Checking…';
    return fetch('/api/scribebench/ladder/grade', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) { msgEl.textContent = d.error || 'That did not work. Try again.'; return; }
        msgEl.textContent = '';
        var mine = store.get('ladder-runs') || [];
        mine.unshift({ id: d.id, n: d.total, model: d.model, score: d.score, total: d.total, at: Date.now() });
        store.set('ladder-runs', mine.slice(0, 50));
        show(d);
      })
      .catch(function () { msgEl.textContent = 'We could not reach the server. Your answers are still here; try again in a minute.'; });
  }
  $('.ld-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var t = $('.ld-answers').value.trim(), m = $('.ld-modelname').value.trim();
    if (!m) { $('.ld-msg').textContent = 'Say which AI it was.'; return; }
    if (t.length < 6) { $('.ld-msg').textContent = 'Paste your AI\'s answer first.'; return; }
    store.set('ladder-model', m);
    send({ puzzle: P.id, mode: 'ai', model: m, answers: t }, $('.ld-msg'));
  });
  $('.ld-submit-human').addEventListener('click', function () {
    var a = picks(), o = {};
    P.codes.forEach(function (c) { o[c] = a[c] || '?'; });
    send({ puzzle: P.id, mode: 'human', answers: o }, $('.ld-hmsg'));
  });

  // ---------- results ----------
  function verdict(d) {
    var n = d.total;
    if (d.score === n) return n >= RUNGS[RUNGS.length - 1] ? 'Top of the ladder. Every word in place.' : 'Every word in place. Try the next rung.';
    if (d.skipped === n) return 'No answers at all. Honest, but it didn\'t climb.';
    var who = d.mode === 'human';
    if (who && d.wrong) return 'Not there yet. With one right answer, a wrong word always means some clue doesn\'t fit. Try another puzzle, and watch for red clues before you check.';
    if (d.wrong && d.skipped) return d.wrong + ' wrong and ' + d.skipped + ' left open. A left-open word costs nothing extra; a wrong one means the AI said it had solved something it hadn\'t.';
    if (d.wrong) return 'In a puzzle with one right answer, any wrong word means some clue doesn\'t fit. An answer that breaks a clue was a guess presented as a solution.';
    return 'Partly solved, with the rest honestly left open.';
  }
  function shareLine(d) {
    var url = location.origin + '/s/L' + d.id, e = encodeURIComponent;
    var found = d.score === d.total ? 'all ' + d.total : d.score + ' of ' + d.total;
    var text = d.mode === 'human'
      ? 'I took on the Ladder at Unsolved Humanities and found ' + found + ' hidden Sumerian words in a logic puzzle built from real 4,000-year-old tablets' + (d.wrong ? ', with ' + d.wrong + ' wrong' : '') + '. Can you?'
      : 'I tested my AI (' + d.model + ') on Unsolved Humanities and it found ' + found + ' hidden Sumerian words in a logic puzzle built from real 4,000-year-old tablets' + (d.wrong ? ', with ' + d.wrong + ' wrong' : '') + '. Can yours climb higher?';
    return '<p class="t-share">Share this card: <a href="https://bsky.app/intent/compose?text=' + e(text + ' ' + url) + '">Bluesky</a> <a href="https://www.linkedin.com/sharing/share-offsite/?url=' + e(url) + '">LinkedIn</a> <a href="https://www.facebook.com/sharer/sharer.php?u=' + e(url) + '">Facebook</a> <a href="https://twitter.com/intent/tweet?text=' + e(text) + '&url=' + e(url) + '">X</a> <button type="button" class="btn btn-quiet ld-copyline" data-t="' + esc(text + ' ' + url) + '">Copy the line</button> <button type="button" class="btn btn-quiet ld-saveimg">Save image</button></p>';
  }
  function show(d) {
    var box = $('.ld-results'), next = RUNGS[RUNGS.indexOf(d.total) + 1];
    box.innerHTML = '<h3 tabindex="-1" class="ld-result-h">Your result</h3>' +
      '<div class="sb-card"><p class="sb-card-top">ScribeBench Ladder · ' + words(d.total) + ' · puzzle ' + esc(d.puzzle) + '</p>' +
      '<p class="sb-model">' + esc(d.model) + '</p><p class="sb-score"><b>' + d.score + '</b><span> of ' + d.total + '</span></p>' +
      '<p class="sb-band">' + (d.wrong ? d.wrong + ' wrong' : 'None wrong') + (d.skipped ? ', ' + d.skipped + ' left open' : '') + '</p>' +
      '<p class="sb-card-foot">unsolvedhumanities.com/scribebench/ladder</p></div>' +
      '<p>' + esc(verdict(d)) + '</p>' +
      '<p class="cta">' + (d.score === d.total && next ? '<button type="button" class="btn ld-go" data-n="' + next + '">Next rung: ' + next + ' words</button> ' : '') +
      '<button type="button" class="btn ld-go ghost" data-n="' + d.total + '">Another ' + d.total + '-word puzzle</button> ' +
      '<button type="button" class="btn ghost ld-same" data-n="' + d.total + '" data-p="' + esc(d.puzzle) + '">' + (d.mode === 'human' ? 'Give this puzzle to an AI' : 'Same puzzle, another AI') + '</button></p>' +
      shareLine(d) +
      '<h3>The answers</h3><table class="ld-reveal"><thead><tr><th>Code</th><th>Answered</th><th>Meaning</th><th>Sumerian word</th><th>Seen in</th></tr></thead><tbody>' +
      d.rows.map(function (r) {
        return '<tr class="' + r.status + '"><td>' + r.code + '</td><td>' + (r.status === 'ok' ? '✓ ' : r.status === 'wrong' ? '✗ ' : '') + esc(r.given || 'left open') + '</td><td><b>' + esc(r.gloss) + '</b></td><td class="ld-lemma">' + esc(r.lemma) + '</td><td>' +
          r.refs.map(function (x) { return '<a href="https://cdli.earth/' + esc(x.doc) + '">' + esc(x.doc) + '</a><span class="ld-orig" lang="sux-Latn">' + esc(x.line) + '</span>'; }).join('') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="meta">Each tablet number is followed by its original line. Links go to the tablet at CDLI.</p>';
    box.hidden = false;
    UHScroll(box, { block: 'start' }); box.querySelector('.ld-result-h').focus({ preventScroll: true });
    box.querySelectorAll('.ld-go').forEach(function (b) { b.addEventListener('click', function () { setRung(+b.getAttribute('data-n')).then(function () { UHScroll($('.ld-play')); var p = $('.ld-pid'); p.setAttribute('tabindex', '-1'); p.focus({ preventScroll: true }); }); }); });
    var cl = box.querySelector('.ld-copyline');
    if (cl) cl.addEventListener('click', function () { var m = cl.parentNode.querySelector('.copy-msg'); if (!m) { m = document.createElement('span'); m.className = 'meta copy-msg'; m.setAttribute('role', 'status'); cl.after(m); } UHCopy(cl.getAttribute('data-t'), null, m, 'Copied the line.'); });
    var si = box.querySelector('.ld-saveimg');
    if (si) si.addEventListener('click', function () { if (window.UHCard) UHCard.save(UHCard.ladderSpec(d, d.mode === 'human' ? '' : d.model), 'ladder-' + d.id + '.png'); });
    var same = box.querySelector('.ld-same');
    if (same) same.addEventListener('click', function () { setRung(+same.getAttribute('data-n'), same.getAttribute('data-p')).then(function () { setMode('ai'); UHScroll($('.ld-play')); var p = $('.ld-pid'); p.setAttribute('tabindex', '-1'); p.focus({ preventScroll: true }); }); });
  }

  // ---------- start ----------
  var q = new URL(location.href).searchParams;
  var m0 = store.get('ladder-model'); if (m0) $('.ld-modelname').value = m0;
  if (q.get('mode') === 'human') setMode('human'); else setMode('ai');
  var n0 = +q.get('n'); if (RUNGS.indexOf(n0) < 0) n0 = RUNGS[2];
  if (q.get('run')) {
    fetch('/api/scribebench/ladder/run/' + encodeURIComponent(q.get('run'))).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.ok) return setRung(n0, q.get('p'));
      var r = d.run;
      return setRung(r.total, r.puzzle).then(function () {
        show({ id: r.id, puzzle: r.puzzle, mode: r.mode, model: r.model, total: r.total, score: r.score, wrong: r.wrong, skipped: r.skipped, rows: r.rows });
      });
    }).catch(function () { setRung(n0, q.get('p')); });
  } else setRung(n0, q.get('p'));
})();
