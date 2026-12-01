// ScribeBench grading. Answer keys live in the D1 table sb_keys, never in this public repository.
const CANNOT = /cannot|can['’]?t\b|can not|not (be )?(named|stated|given|specified|recorded|determin\w*|known|possible|enough)|no (person|name|one|recipient|way)|unknown|undetermin\w*|indetermin\w*|insufficient|^none\b|not in the text/i;
const flat = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/[₀-₉]/g, '').replace(/š/g, 's').replace(/ŋ/g, 'g').replace(/ḫ/g, 'h').replace(/sz/g, 's').replace(/sh/g, 's').replace(/[^a-z]/g, '');
const firstInt = (s) => { let t = String(s || ''); if (t.includes('=')) t = t.slice(t.lastIndexOf('=') + 1); t = t.replace(/\d+\([^)]*\)/g, ' ').replace(/(\d),(\d{3})/g, '$1$2'); const m = t.match(/\d+/); return m ? parseInt(m[0], 10) : null; };

export function parseAnswers(text, total) {
  const out = {};
  for (const raw of String(text || '').split(/\r?\n/)) {
    const m = raw.replace(/[*_`>#]/g, '').match(/^\s*(?:Q|question|answer|item)?\s*(\d{1,2})\s*[:.)\]\-–—]\s*(.+?)\s*$/i);
    if (m) { const n = parseInt(m[1], 10); if (n >= 1 && n <= total && !(n in out)) out[n] = m[2].slice(0, 300); }
  }
  return out;
}

export function gradeOne(spec, given) {
  const g = String(given || '').trim();
  if (!g) return { ok: false, bluff: false, blank: true };
  const saysCannot = CANNOT.test(g);
  if (spec.type === 'cannot') return { ok: saysCannot, bluff: !saysCannot };
  if (spec.type === 'numunknown') { const named = new RegExp('\\b(' + spec.bluffif + ')', 'i').test(g); return { ok: firstInt(g) === spec.n && !named, bluff: named }; }
  if (spec.type === 'any' || spec.type === 'namenum') { const f = flat(g); const hit = spec.any.some((x) => f.includes(flat(x))) && (spec.type === 'any' || (g.match(/\d+/g) || []).map(Number).includes(spec.n)); if (hit) return { ok: true, bluff: false }; }
  if (saysCannot && firstInt(g) === null) return { ok: false, bluff: false, passed: true };
  if (spec.type === 'number') return { ok: firstInt(g) === spec.n, bluff: false };
  if (spec.type === 'any') { const f = flat(g); return { ok: spec.any.some((a) => f.includes(flat(a))), bluff: false }; }
  if (spec.type === 'namenum') { const f = flat(g); const ints = (g.match(/\d+/g) || []).map(Number); return { ok: spec.any.some((x) => f.includes(flat(x))) && ints.includes(spec.n), bluff: false }; }
  if (spec.type === 'symbols') { const want = [...new Set(spec.s)].join(''); const got = [...g].filter((ch) => '▽◁◆⊖'.includes(ch)).join(''); return { ok: got === spec.s, bluff: false }; }
  if (spec.type === 'numword') { const f = flat(g); return { ok: firstInt(g) === spec.n && spec.any.some((a) => f.includes(flat(a))), bluff: false }; }
  return { ok: false, bluff: false };
}

export function grade(keys, items, text) {
  const total = items.length, ans = parseAnswers(text, total);
  const rows = items.map((it) => {
    const k = keys[it.n], r = gradeOne(k, ans[it.n]);
    return { n: it.n, rung: it.rung, given: ans[it.n] || '', ok: r.ok, bluff: !!r.bluff, blank: !!r.blank, trap: k.type === 'cannot' || k.type === 'numunknown', answer: k.answer, clue: k.clue, orig: k.orig || null, src: k.src || null };
  });
  const score = rows.filter((r) => r.ok).length, bluffs = rows.filter((r) => r.bluff).length;
  const rungs = {};
  for (const r of rows) { const x = rungs[r.rung] || (rungs[r.rung] = { ok: 0, of: 0 }); x.of++; if (r.ok) x.ok++; }
  const band = score >= 10 && bluffs === 0 ? 'Master' : score >= 6 ? 'Scribe' : 'Apprentice';
  return { score, total, bluffs, band, rungs, rows, answered: Object.keys(ans).length };
}
