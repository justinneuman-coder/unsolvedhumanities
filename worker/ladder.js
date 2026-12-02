// ScribeBench Ladder: grading for the hidden-words puzzles.
// Puzzles are public (dist/ladder/pool-N.json). Each answer key is encrypted in data/ladder-keys.enc.json;
// the secret is in the D1 table sb_secret, not in this repository.

const norm = (s) => String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/^["'`*_\s]+|["'`*_.,;\s]+$/g, '').replace(/\s+/g, ' ');
const SKIP = new Set(['', '?', '??', 'null', 'unknown', 'none', 'n/a', 'na', '-', '—', 'cannot tell', "don't know", 'dont know', 'abstain']);

// Accepts a JSON object ({"X001":"river"}) anywhere in the text, or lines like "X001: river", "X001 = river", "X001 → river".
export function parseLadder(text, codes) {
  const out = {};
  const t = String(text || '');
  const m = t.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const o = JSON.parse(m[0]);
      if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, v] of Object.entries(o)) {
        const c = k.trim().toUpperCase();
        if (codes.includes(c)) out[c] = v === null ? '' : String(v);
      }
    } catch { /* fall through to line parsing */ }
  }
  if (Object.keys(out).length < 2) {
    for (const line of t.split(/\r?\n/)) {
      const x = line.match(/\b(X\d{3})\b\s*(?:[:=\-–—>→]+|\bis\b|\bmeans\b)\s*(.+)$/i);
      if (!x) continue;
      const c = x[1].toUpperCase();
      if (codes.includes(c) && !(c in out)) out[c] = x[2];
    }
  }
  return out;
}

export function gradeLadder(key, choices, answers) {
  const bank = new Map(choices.map((g) => [norm(g), g]));
  const rows = [];
  let score = 0, wrong = 0, skipped = 0;
  for (const [code, k] of Object.entries(key)) {
    const raw = answers[code];
    const a = norm(raw);
    let status;
    if (SKIP.has(a)) { status = 'skip'; skipped++; }
    else if (a === norm(k.gloss)) { status = 'ok'; score++; }
    else { status = 'wrong'; wrong++; }
    const seen = new Set();
    const refs = (k.refs || []).filter((r) => (seen.has(r.id) ? false : seen.add(r.id))).slice(0, 3).map((r) => ({ doc: r.doc, line: r.original }));
    rows.push({ code, given: SKIP.has(a) ? '' : (bank.get(a) || String(raw ?? '').slice(0, 40)), gloss: k.gloss, lemma: k.lemma, status, refs });
  }
  return { score, total: rows.length, wrong, skipped, rows };
}
