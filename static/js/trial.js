// Trial runs: one task at a time, pasted into any chat app, checked in the browser.
(function () {
  var root = document.getElementById('trial');
  if (!root) return;
  var kind = root.dataset.kind, data = null, item = null;
  var $ = function (s) { return root.querySelector(s); };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (w) { return w.toLowerCase().replace(/v/g, 'u').replace(/j/g, 'i').replace(/[^a-z]/g, ''); };
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  function prompt(it) {
    if (kind === 'latin') return 'I\'m helping Unsolved Humanities test how well AI reads Roman inscriptions.\n\nBelow is a real Latin inscription, printed the way epigraphers print it. One word that is clearly carved on the stone has been hidden and replaced by [MASK:' + it.letters + ']. The hidden word has ' + it.letters + ' letters.\n\nHow to read the marks: D(is) means an abbreviation the editor has expanded. [abc] means letters lost from the stone and supplied by the editor. [---] means a gap of unknown length. <abc> means letters the carver left out. {abc} means letters carved by mistake.\n\nPlease don\'t search the web or look this inscription up. Use what you know.\n\nGive your three best guesses for the hidden word, best first, one per line, spelled as carved and in the form the grammar needs. Then add one sentence explaining your first guess.\n\nInscription:\n' + it.text;
    if (kind === 'egypt') return 'I\'m helping Unsolved Humanities put ancient Egyptian into English.\n\nBelow is one real sentence of ancient Egyptian (' + it.phase + ', ' + it.date + '), in hieroglyphs and in the standard scholarly transliteration, with grammar tags.\n\nPlease don\'t search the web or look it up. Use what you know.\n\nStart with the most interesting thing about this sentence, in a sentence or two. Then translate it into plain, natural English, keeping names as names and marking doubtful words with [?]. Read the grammar tags before the dictionary meaning of each word: a word tagged PTCL (particle) or AUX (auxiliary), for example ꜥḥꜥ.n, is usually grammar ("then"), not a verb such as "stand". Where scholars read a construction in more than one way, say which reading you chose and why. Then explain it word by word, briefly.\n\nHieroglyphs: ' + it.hieroglyphs + '\nTransliteration: ' + it.transliteration + '\nGrammar tags: ' + it.glossing;
    if (kind === 'cape') return 'I\'m helping Unsolved Humanities put the records of the Dutch East India Company into English.\n\nBelow is one handwritten page from a volume of letters and papers sent from the Cape of Good Hope to the Company\'s directors between 1651 and 1680, in 17th-century Dutch. It was transcribed by a machine, so some words are wrong. Parts of these records were translated or summarised into English long ago, but most pages have no English we have found.\n\nPlease don\'t search the web for this page. Use what you know.\n\nStart your answer with the single most interesting thing on this page, in a sentence or two, and why it\'s worth noticing. Be honest: if it\'s routine business, say what it shows about life at the Cape.\n\n1. Translate the page into plain modern English. Keep names as written. Mark doubtful readings [?] and anything you can\'t make out [illegible]. Don\'t invent.\n2. Summarize the page in one or two sentences.\n3. List the people, places, dates and ships it mentions.\n4. List any words where you\'re sure the machine transcription is wrong, with your reading.\n\nPage (' + it.id + '):\n' + it.lines.join('\n');
    return 'I\'m helping Unsolved Humanities draft English translations of Sumerian clay tablets that have no English in Oracc\'s data.\n\nBelow is a real tablet from about 4,000 years ago, transliterated by scholars line by line. "o" lines are on the front and "r" lines on the back. Numbers like 3(diš) mean 3. {d} marks a god\'s name and {ki} a place name.\n\nPlease don\'t search the web or look this tablet up. Use what you know.\n\nStart your answer with the most interesting thing about this tablet, in a sentence or two, and why. Be honest: if it\'s an ordinary receipt, say what it shows about daily life.\n\nThen give the meaning of each word, line by line. Mark personal names as names. Then write an English translation of the whole tablet.\n\nTablet:\n' + it.lines.map(function (l) { return l[0] + '  ' + l[1]; }).join('\n');
  }

  function pick() {
    var seen = store.get('uh-seen-' + kind) || [];
    var pool = data.filter(function (d) { return seen.indexOf(d.id) < 0; });
    if (!pool.length) { pool = data; seen = []; }
    item = pool[Math.floor(Math.random() * pool.length)];
    seen.push(item.id); store.set('uh-seen-' + kind, seen);
    show();
  }

  function show() {
    $('.t-id').textContent = item.id + (item.label ? ', ' + item.label : '');
    $('.t-text').innerHTML = kind === 'egypt' ? '<p class="hiero" lang="egy-Egyp">' + esc(item.hieroglyphs) + '</p><p class="translit" lang="egy-Latn">' + esc(item.transliteration) + '</p>'
      : kind === 'cape' ? '<div class="htr">' + item.lines.map(esc).join('<br>') + '</div>'
      : kind === 'latin' ? esc(item.text).replace(/\[MASK:(\d+)\]/, '<mark>[MASK:$1]</mark>')
      : '<table class="lines-table"><thead><tr><th scope="col">Line</th><th scope="col">Sumerian</th></tr></thead><tbody>' + item.lines.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td><td class="translit" lang="sux-Latn">' + esc(l[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
    $('.t-prompt').value = prompt(item);
    $('.t-answer').value = '';
    $('.t-result').innerHTML = '';
    $('.t-result').hidden = true;
  }

  function guesses(txt, n) {
    var out = [];
    txt.split(/\n+/).forEach(function (line) {
      if (out.length >= 3) return;
      var toks = (line.match(/[A-Za-zÀ-ÿ]+/g) || []).filter(function (t) { return t.length >= 2; });
      if (!toks.length) return;
      var exact = toks.filter(function (t) { return norm(t).length === n; });
      out.push((exact[0] || toks[0]));
    });
    return out;
  }

  function check() {
    var ans = $('.t-answer').value.trim();
    if (!ans) { $('.t-answer').focus(); return; }
    var r = $('.t-result'), html = '', verdict = '';
    if (kind === 'latin') {
      var g = guesses(ans, item.letters), target = norm(item.answer);
      var rank = -1; g.forEach(function (x, i) { if (rank < 0 && norm(x) === target) rank = i; });
      verdict = rank === 0 ? 'Right on the first guess' : rank > 0 ? 'Right on guess ' + (rank + 1) : 'Not in the first three guesses';
      html = '<p class="t-verdict ' + (rank === 0 ? 'ok' : rank > 0 ? 'near' : 'miss') + '"><b>' + verdict + '.</b></p>'
        + '<p>We read your AI\'s guesses as: <b>' + (g.length ? g.map(esc).join(', ') : 'nothing we could find') + '</b>.</p>'
        + '<p>The word on the stone: <b>' + esc(item.answer) + '</b>. <a href="' + esc(item.source) + '">See the inscription in the Epigraphic Database Heidelberg</a>.</p>'
        + '<p class="meta">In our first full test, Claude Opus 5.5 got 91 of these 200 right on its first guess. A miss is normal and still useful.</p>';
    } else if (kind === 'egypt') {
      verdict = 'Sender was shown the Egyptologists\' German';
      var check = 'Here is how Egyptologists of the Thesaurus Linguae Aegyptiae translated the same sentence, into German:\n\n' + item.german + '\n\nCompare it honestly with your English. Is the meaning the same, close (same gist, a real difference in a word, tense or person), or different? Say exactly what differs, in plain English, and translate their German into English so I can see it.';
      html = '<p class="t-verdict near"><b>Now check it against the experts.</b> Egyptologists have translated this sentence into German:</p><blockquote lang="de">' + esc(item.german) + '</blockquote>'
        + '<p>Don\'t read German? Copy this and paste it back into the same chat. Your AI will compare its own English with the experts\' German and tell you honestly how it did.</p>'
        + '<p><button type="button" class="btn btn-quiet t-copy2" data-text="' + esc(check) + '">Copy the check</button></p>'
        + '<p class="meta">' + esc(item.label) + ' Source: Thesaurus Linguae Aegyptiae, CC BY-SA 4.0.</p>';
    } else if (kind === 'cape') {
      verdict = 'Draft translation';
      html = '<p class="t-verdict near"><b>Now check it against the page itself.</b> The machine transcription has errors, and so may your AI. <a href="' + esc(item.image) + '">Open the scan at the Nationaal Archief</a> and look at the handwriting. Does the English fit what you can make out? Your AI\'s translation is a draft, and we haven\'t yet checked this page against older English summaries of the Cape records. Send it to us and it joins the queue, labeled unverified.</p>';
    } else {
      verdict = 'Draft translation';
      html = '<p class="t-verdict near"><b>Now compare.</b> Below is what the Sumerian dictionary says each word means. Did your AI get the numbers, the goods, the names and the verbs? Nobody has put this tablet into English on Oracc, so your AI\'s translation is a new draft. Send it to us and it joins the queue, labeled unverified.</p>'
        + '<table class="lines-table"><thead><tr><th>Line</th><th>Sumerian</th><th>Dictionary meanings</th></tr></thead><tbody>'
        + item.lines.map(function (l) { return '<tr><td>' + esc(l[0]) + '</td><td class="translit" lang="sux-Latn">' + esc(l[1]) + '</td><td>' + esc(l[2]) + '</td></tr>'; }).join('') + '</tbody></table>'
        + (item.draft ? '<p><b>Our first AI draft, for comparison:</b> ' + esc(item.draft) + ' <span class="meta">Also unverified.</span></p>' : '')
        + '<p class="meta"><a href="' + esc(item.cdli) + '">See the tablet at CDLI</a>. ' + esc(item.label || '') + '</p>';
    }
    var app = ($('.t-app').value || '').trim();
    var mailBody = (kind === 'latin' ? 'Trial run: latin ' : kind === 'egypt' ? 'Egyptian sentence: ' : kind === 'cape' ? 'Cape page draft: ' : 'Tablet draft: ') + item.id + '\nAI app and model: ' + (app || '(not given)') + '\nResult: ' + verdict + '\n\nWhat the AI said:\n' + ans.slice(0, 1500);
    last = { kind: kind, item: item.id, app: app, verdict: verdict, answer: ans, mail: mailBody };
    var who = store.get('uh-name') || '', mail = store.get('uh-email') || '';
    html += '<form class="t-send" novalidate><h3>Send it to us</h3>'
      + '<p>It goes straight onto the site\'s <a href="/sent-in/">Sent in</a> page, labeled <b>submitted, unverified</b>. Answers up to 60,000 characters are saved whole; a longer one is refused with a message, never cut short. <a href="/privacy/">What we store</a>.</p>'
      + '<label>' + (kind === 'egypt' ? 'Anything to add? Paste your AI\'s self-check here, or your own correction' : 'Anything to add? A correction, a doubt, something you noticed') + ' <span class="meta">(optional, shown publicly)</span><textarea class="t-note" rows="4"></textarea></label>'
      + '<label>Your name, for credit <span class="meta">(optional, shown publicly)</span><input class="t-name" autocomplete="name" value="' + esc(who) + '"></label>'
      + '<label>Your email <span class="meta">(optional, never shown; only so we can write back)</span><input class="t-email" type="email" autocomplete="email" value="' + esc(mail) + '"></label>'
      + '<input class="t-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'
      + '<p class="meta">By sending, you publish this under <a href="/terms/">our terms</a> (CC BY-SA 4.0).</p>' + '<p class="cta"><button type="submit" class="btn t-submit">Send us this result</button><button type="button" class="btn btn-quiet t-next2">Try another</button></p>'
      + '<p class="t-sent meta" role="status"></p></form>';
    var brag = { latin: 'I just tested my AI on a real Roman inscription.', egypt: 'I just tested my AI on a real line of Egyptian hieroglyphs.', cape: 'I just read a page of a 1600s letter from the Cape of Good Hope with my AI.', tablet: 'I just helped put a 4,000-year-old clay tablet into English.' }[kind] + ' Try one:';
    var url = location.origin + location.pathname;
    var t = encodeURIComponent(brag + ' ' + url);
    html += '<div class="share"><p class="card-line">' + esc(brag) + '</p><p class="share-links"><a href="https://bsky.app/intent/compose?text=' + t + '">Post on Bluesky</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url) + '">Post on LinkedIn</a><a href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url) + '">Post on Facebook</a><a href="https://twitter.com/intent/tweet?text=' + t + '">Post on X</a></p></div>';
    r.innerHTML = html; r.hidden = false;
    var head = r.querySelector('.t-verdict, h3, p'); if (head) { head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: true }); window.UHScroll && UHScroll(head, { block: 'start' }); }
    var n = (store.get('uh-count-' + kind) || 0) + 1; store.set('uh-count-' + kind, n);
    $('.t-count').textContent = 'You\'ve tried ' + n + ' on this device.';
  }

  var last = null;
  root.addEventListener('submit', function (e) {
    var f = e.target.closest('.t-send'); if (!f || !last) return;
    e.preventDefault();
    var btn = f.querySelector('.t-submit'), out = f.querySelector('.t-sent');
    var name = f.querySelector('.t-name').value.trim(), email = f.querySelector('.t-email').value.trim();
    store.set('uh-name', name); store.set('uh-email', email);
    if (btn.getAttribute('aria-disabled') === 'true') return;
    btn.setAttribute('aria-disabled', 'true'); btn.textContent = 'Sending…'; out.textContent = '';
    fetch('/api/submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: last.kind, item: last.item, app: last.app, verdict: last.verdict, answer: last.answer, note: f.querySelector('.t-note').value, name: name, email: email, website: f.querySelector('.t-hp').value }) })
      .then(function (r) { return r.json().then(function (d) { return { r: r, d: d }; }); })
      .then(function (x) {
        if (!x.r.ok || !x.d.ok) throw new Error(x.d.error || 'failed');
        btn.textContent = 'Sent'; out.setAttribute('tabindex', '-1');
        out.innerHTML = '<b>Thank you. It\'s in, as number ' + x.d.id + '.</b> <a href="/sent-in/#s' + x.d.id + '">See it on the Sent in page</a>. ' + (x.d.saved ? 'We saved all ' + x.d.saved.answer_chars.toLocaleString('en-US') + ' characters. ' : '') + 'If a reader checks it, they\'ll mark it right, close or wrong.';
        var n = (store.get('uh-sent') || 0) + 1; store.set('uh-sent', n); out.focus();
      })
      .catch(function (err) {
        btn.removeAttribute('aria-disabled'); btn.textContent = 'Send us this result';
        out.innerHTML = esc(err.message && err.message !== 'failed' && err.message !== 'Failed to fetch' ? err.message : 'That didn\'t go through.') + ' You can also <a href="mailto:info@ultra-normal.com?subject=' + encodeURIComponent('Result: ' + last.item) + '&body=' + encodeURIComponent(last.mail) + '">send it by email</a> (the email version is shortened).';
      });
  });
  root.addEventListener('click', function (e) {
    if (e.target.closest('.t-copy')) UHCopy($('.t-prompt').value, $('.t-prompt'), $('.copy-msg'), 'Copied. Now paste it into your chat app.');
    if (e.target.closest('.t-copy2')) { var c = e.target.closest('.t-copy2'), m = c.parentNode.querySelector('.copy-msg'); if (!m) { m = document.createElement('span'); m.className = 'meta copy-msg'; m.setAttribute('role', 'status'); c.after(m); } UHCopy(c.dataset.text, null, m, 'Copied. Paste it into the same chat.'); }
    if (e.target.closest('.t-next') || e.target.closest('.t-next2')) { pick(); UHScroll(root); var id = $('.t-id'); id.setAttribute('tabindex', '-1'); id.focus({ preventScroll: true }); }
    if (e.target.closest('.t-check')) check();
  });
  fetch(root.dataset.src).then(function (r) { return r.json(); }).then(function (d) {
    data = d; pick();
    var n = store.get('uh-count-' + kind); if (n) $('.t-count').textContent = 'You\'ve tried ' + n + ' on this device.';
  }).catch(function () { $('.t-text').textContent = 'The tasks didn\'t load. Reload the page to try again.'; });
})();
