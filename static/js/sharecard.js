// Share card for ScribeBench results: 1200 x 630, drawn on a canvas.
// Used in the browser ("Save image") and at build time to pre-render link-preview images.
(function () {
  var W = 1200, H = 630, INK = '#14213d', GOLD = '#f2b134', SOFT = '#c9d2e3', DISPLAY = '"Bricolage Grotesque", "Helvetica Neue", Arial, sans-serif', SERIF = '"Source Serif 4", Georgia, serif';

  function wrap(ctx, text, maxW) {
    var words = String(text).split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  // A field of cuneiform-style wedges: a triangular head with a short tail, in rows like a ruled tablet.
  function wedges(ctx, x0, y0, w, h, seed) {
    var s = seed || 7; var r = function () { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    for (var y = y0 + 34; y < y0 + h; y += 62) {
      ctx.strokeStyle = 'rgba(242,177,52,0.18)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, y + 26); ctx.lineTo(x0 + w, y + 26); ctx.stroke();
      for (var x = x0 + 14 + r() * 16; x < x0 + w - 24;) {
        var n = 1 + Math.floor(r() * 3), a = 0.28 + r() * 0.3;
        ctx.fillStyle = 'rgba(242,177,52,' + a + ')';
        for (var k = 0; k < n; k++) {
          var kind = r();
          ctx.save(); ctx.translate(x, y + (r() * 4 - 2));
          if (kind < 0.5) { // vertical wedge: head on top, tail tapering down
            ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(1.5, 11); ctx.lineTo(0.8, 24); ctx.lineTo(-0.8, 24); ctx.lineTo(-1.5, 11); ctx.closePath(); ctx.fill(); x += 16;
          } else if (kind < 0.82) { // horizontal wedge: head on the left, tail to the right
            ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 16); ctx.lineTo(11, 8.8); ctx.lineTo(26, 7.8); ctx.lineTo(26, 6.2); ctx.lineTo(11, 5.2); ctx.closePath(); ctx.fill(); x += 30;
          } else { // corner wedge (Winkelhaken)
            ctx.beginPath(); ctx.moveTo(15, -2); ctx.lineTo(0, 7); ctx.lineTo(15, 16); ctx.lineTo(10, 7); ctx.closePath(); ctx.fill(); x += 20;
          }
          ctx.restore();
        }
        x += 18 + r() * 26;
      }
    }
    ctx.restore();
  }

  // spec: { headline, tag, score, total, unit, line, foot, url, seed }
  function draw(canvas, spec) {
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    wedges(ctx, 880, 0, 320, H, spec.seed);
    var g = ctx.createLinearGradient(820, 0, 930, 0); g.addColorStop(0, INK); g.addColorStop(1, 'rgba(20,33,61,0)');
    ctx.fillStyle = g; ctx.fillRect(820, 0, 110, H);
    var L = 72;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff'; ctx.font = '700 30px ' + DISPLAY; ctx.fillText('Unsolved Humanities', L, 78);
    var mw = ctx.measureText('Unsolved Humanities').width;
    ctx.fillStyle = 'rgba(242,177,52,0.55)'; ctx.fillRect(L + mw + 18, 56, 2, 26);
    ctx.fillStyle = GOLD; ctx.font = '500 26px ' + DISPLAY; ctx.fillText(spec.kicker || 'ScribeBench', L + mw + 36, 78);
    ctx.fillStyle = '#fff'; ctx.font = '400 40px ' + SERIF;
    var hl = wrap(ctx, spec.headline, 740).slice(0, 2), y = 150;
    hl.forEach(function (t) { ctx.fillText(t, L, y); y += 52; });
    if (spec.tag) { ctx.fillStyle = GOLD; ctx.font = 'italic 400 26px ' + SERIF; ctx.fillText(spec.tag, L, y - 6); y += 30; }
    var big = spec.tag ? 190 : 210, base = Math.min(Math.max(y + big - 30, 380), 440);
    ctx.fillStyle = GOLD; ctx.font = '700 ' + big + 'px ' + DISPLAY; ctx.fillText(String(spec.score), L - 8, base);
    var sw = ctx.measureText(String(spec.score)).width;
    ctx.fillStyle = SOFT; ctx.font = '400 72px ' + SERIF; ctx.fillText('/' + spec.total, L + sw + 4, base);
    var tw = ctx.measureText('/' + spec.total).width;
    if (spec.unit) { ctx.fillStyle = SOFT; ctx.font = '400 30px ' + SERIF; ctx.fillText(spec.unit, L + sw + tw + 22, base); }
    ctx.fillStyle = '#fff'; ctx.font = '600 34px ' + SERIF; ctx.fillText(spec.line, L, base + 58);
    var foot = spec.foot || 'Can yours do better?';
    ctx.fillStyle = SOFT; ctx.font = '400 25px ' + SERIF; ctx.fillText(foot, L, H - 46);
    var fw = ctx.measureText(foot + '  ').width;
    ctx.fillStyle = GOLD; ctx.font = '600 25px ' + SERIF; ctx.fillText(spec.url, L + fw, H - 46);
    return canvas;
  }

  var times = function (n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; };
  var clip = function (s, n) { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  // Specs for the two tests. `who` is the AI's name, or empty for the generic preview image.
  function sbSpec(d, who) {
    var hard = d.form === 'sux-b';
    return {
      kicker: 'ScribeBench',
      headline: 'I tested ' + (who ? clip(who, 26) : 'my AI') + ' on real 4,000-year-old Sumerian tablets.',
      tag: hard ? 'Hard form: cuneiform signs only' : '',
      score: d.score, total: d.total, unit: 'questions right',
      line: (d.band ? d.band + ', ' : '') + (d.bluffs ? 'bluffed ' + times(d.bluffs) : 'no bluffs'),
      url: 'unsolvedhumanities.com/scribebench', seed: d.score * 31 + d.total
    };
  }
  function ladderSpec(d, who) {
    var human = d.mode === 'human';
    return {
      kicker: 'The Ladder',
      headline: who === null ? 'Hidden words in real 4,000-year-old Sumerian tablets.' : human ? 'I took on a logic puzzle built from real Sumerian tablets.' : 'I gave ' + (who ? clip(who, 26) : 'my AI') + ' a logic puzzle built from real Sumerian tablets.',
      tag: d.total + '-word rung',
      score: d.score, total: d.total, unit: 'hidden words found',
      line: d.wrong < 0 ? 'Some words wrong' : d.wrong ? (d.wrong === 1 ? '1 word wrong' : d.wrong + ' words wrong') : d.score === d.total ? 'Every word in place' : 'None wrong, the rest left open',
      url: 'unsolvedhumanities.com/scribebench/ladder', seed: d.score * 17 + d.total
    };
  }

  function save(spec, name) {
    var c = draw(document.createElement('canvas'), spec);
    c.toBlob(function (blob) {
      var file = new File([blob], name, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) {
        navigator.share({ files: [file] }).catch(function () {});
        return;
      }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }, 'image/png');
  }
  function saveWhenReady(spec, name) {
    var f = document.fonts;
    if (f && f.load) Promise.all([f.load('700 30px "Bricolage Grotesque"'), f.load('500 24px "Bricolage Grotesque"'), f.load('400 40px "Source Serif 4"'), f.load('600 34px "Source Serif 4"'), f.load('italic 400 26px "Source Serif 4"')]).then(function () { save(spec, name); }, function () { save(spec, name); });
    else save(spec, name);
  }

  window.UHCard = { draw: draw, sbSpec: sbSpec, ladderSpec: ladderSpec, save: saveWhenReady, W: W, H: H };
})();
