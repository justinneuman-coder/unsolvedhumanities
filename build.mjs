// Builds the static site into dist/. No dependencies: `node build.mjs`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const SITE = 'https://unsolvedhumanities.com';
const REPO = 'https://github.com/justinneuman-coder/unsolvedhumanities';
const CARD = "I've signed up to donate my spare AI tokens to Unsolved Humanities.";

const MODES = {
  transcribe: ['Transcribe', 'Turn images or recordings of a text into text.'],
  translate: ['Translate', 'Put a text that has been read into a language more people can read.'],
  join: ['Join', 'Find the pieces of a broken or scattered document that belong together.'],
  restore: ['Restore, date, attribute', 'Fill a gap, or say when, where or by whom something was made.'],
  link: ['Link', 'Connect the people, places and events that appear across many records.'],
  decipher: ['Decipher', 'Work out a script or a language nobody can read.'],
};
const QUESTIONS = [
  ['corpus', 'Corpus', 'Is the material digitized and open?'],
  ['check', 'Check', 'Is there a way to know a result is right?'],
  ['chunk', 'Chunk', 'Can the work be split into pieces one agent can finish?'],
];
const WORD = { yes: 'Yes', partly: 'Partly', no: 'No' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const problems = readdirSync('problems')
  .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
  .map((f) => ({ slug: f.replace(/\.json$/, ''), ...JSON.parse(readFileSync(`problems/${f}`, 'utf8')) }));
for (const p of problems) {
  for (const [k] of QUESTIONS) if (!WORD[p[k]?.rating]) throw new Error(`${p.slug}: ${k}.rating must be yes, partly or no`);
  if (!MODES[p.mode]) throw new Error(`${p.slug}: unknown mode "${p.mode}"`);
  if (!p.sources?.length) throw new Error(`${p.slug}: at least one source is required`);
  if (p.image) for (const k of ['file', 'alt', 'credit', 'license', 'source']) if (!p.image[k]) throw new Error(`${p.slug}: image.${k} is required (no image goes up without a holder, a license and a link)`);
}
const modeOrder = Object.keys(MODES);

// ---------- packs ----------
// A problem with pack "ready" and a pack_dir has a pack folder. Its scored runs
// are read from packs/<dir>/results/<run>/score.json (written by score.py).
// A problem may list further packs in more_packs: [{dir, title}].
const loadRuns = (slug) => {
  const dir = `packs/${slug}/results`;
  return existsSync(dir)
    ? readdirSync(dir).filter((r) => existsSync(`${dir}/${r}/score.json`)).sort().reverse()
        .map((r) => JSON.parse(readFileSync(`${dir}/${r}/score.json`, 'utf8')))
    : [];
};
const packs = problems.filter((p) => p.pack === 'ready').flatMap((p) => {
  const list = [{ dir: p.pack_dir, title: p.pack_title || p.title }, ...(p.more_packs || [])];
  return list.map(({ dir, title }) => {
    if (!dir || !existsSync(`packs/${dir}`)) throw new Error(`${p.slug}: a ready pack needs a folder in packs/ (${dir})`);
    return { problem: p, slug: dir, title, runs: loadRuns(dir) };
  });
}).sort((a, b) => (b.slug === 'sumerian-letters') - (a.slug === 'sumerian-letters'));
const packFor = (p) => packs.find((k) => k.problem === p);
const PROPER = /^(Sumerian|Akkadian|Latin|Greek|Roman|Egyptian|Dutch|Renaissance|Tibetan|Inka|Indus|Linear|Proto-Elamite|Cairo|Oxyrhynchus|Herculaneum)\b/;
const lc1 = (t) => (PROPER.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
// ---------- Start here, trial runs, and the Sumerian work queue ----------
const QDIR = 'packs/sumerian-queue';
const qBatches = JSON.parse(readFileSync(`${QDIR}/queue/batches.json`, 'utf8')).batches;
const qSource = gunzipSync(readFileSync(`${QDIR}/queue/source.jsonl.gz`)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const qTablets = qSource.length;
// CDLI cross-check (data/cdli-status.json): CDLI's public text data of August 2022, joined by P-number.
const CDLI = JSON.parse(readFileSync('data/cdli-status.json', 'utf8'));
const cdliEn = new Set(CDLI.english), cdliMissing = new Set(CDLI.not_in_dump);
const cdliNote = (pid) => cdliEn.has(pid) ? `<span class="first-lv cmp">CDLI already has English for this one. <a href="https://cdli.earth/${pid}">Compare</a>.</span>` : cdliMissing.has(pid) ? '<span class="first-lv">No English on Oracc. Not yet checked against CDLI.</span>' : '<span class="first-lv">No English on Oracc, or in CDLI\'s 2022 data. <a href="/checks/#first">What that means</a>.</span>';
// Counts from the Oracc epsd2/admin/ur3 export we indexed (timestamp 2022-12-07): 80,181 texts, 3 with English.
const UR3_TOTAL = 80181, UR3_ENGLISH = 3;
const qRuns = {};
for (const b of existsSync(`${QDIR}/results`) ? readdirSync(`${QDIR}/results`, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) {
  for (const r of readdirSync(`${QDIR}/results/${b.name}`, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const p = `${QDIR}/results/${b.name}/${r.name}/score.json`;
    if (existsSync(p)) (qRuns[b.name] ||= []).push(JSON.parse(readFileSync(p, 'utf8')));
  }
}
// Count items, not folders (audit UH-17): a batch is done only when a run covers all of it,
// and totals count each item once however many runs drafted it.
const isComplete = (r) => (r.coverage || 'complete') === 'complete' && !(r.missing > 0);
const doneOf = (runs) => Object.keys(runs).filter((b) => runs[b].some(isComplete));
const uniq = (runs, key, ok) => new Set(Object.values(runs).flatMap((rs) => rs.flatMap((r) => r.rows.filter(ok).map((x) => x[key])))).size;
const qDone = doneOf(qRuns).length;
const qPartial = Object.keys(qRuns).length - qDone;
const qDrafts = uniq(qRuns, 'pid', (x) => (x.translation || '').trim());
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const doneSet = new Set(Object.keys(qRuns).filter((b) => qRuns[b].some((r) => (r.coverage || 'complete') === 'complete' && !(r.missing > 0))));
const qDraftedPids = new Set(Object.values(qRuns).flatMap((rs) => rs.flatMap((r) => r.rows.filter((x) => (x.translation || '').trim()).map((x) => x.pid))));
const runTablets = qSource.filter((r) => !qDraftedPids.has(r.pid) && !cdliEn.has(r.pid) && ['Administrative', 'Letter', 'Legal'].includes(r.genre))
  .filter((r) => { const n = r.lines.reduce((k, l) => k + l.words.length, 0); return n >= 6 && n <= 24 && !/seal/i.test(r.designation || '') && r.lines.every((l) => /^[or] /.test(l.label)); })
  .sort((a, b) => hash(a.pid) - hash(b.pid)).slice(0, 800)
  .map((r) => ({ id: r.pid, label: `${r.designation}. ${r.provenience}, ${String(r.genre).toLowerCase()}. Queue batch ${r.batch}`, cdli: `https://cdli.earth/${r.pid}`,
    lines: r.lines.map((ln) => [ln.label, ln.words.map((w) => w.form).join(' '), ln.words.map((w) => (w.kind === 'number' ? String(w.value) : w.kind === 'name' ? `${w.cf} (name)` : w.sense || w.gw)).join('; ')]) }));
const latKey = Object.fromEntries(readFileSync('packs/latin-inscriptions/tasks/answers.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => { const d = JSON.parse(l); return [d.id, d]; }));
const runLatin = readFileSync('packs/latin-inscriptions/tasks/tasks.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  .filter((t) => latKey[t.id].answer !== latKey[t.id].answer.toUpperCase()).map((t) => ({ id: t.id, letters: t.letters, text: t.text, answer: latKey[t.id].answer, source: latKey[t.id].source }));
const fmt = (n) => n.toLocaleString('en-US');
const NEWS = JSON.parse(readFileSync('data/news.json', 'utf8')).sort((a, b) => b.date.localeCompare(a.date));
// What we know about earlier English, and what kind of work each item is (data/novelty.json).
const NOV = JSON.parse(readFileSync('data/novelty.json', 'utf8'));
const CF_TOKEN = (JSON.parse(readFileSync('data/analytics.json', 'utf8')).cfBeaconToken || '').trim();
const BEACON = CF_TOKEN ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: CF_TOKEN })}'></script>` : '';
const NO_AN = CF_TOKEN ? 'No ads, no cookies, no tracking across sites. We count visits with Cloudflare Web Analytics.' : 'No ads, no analytics.';
const NOV_STATUS = { unknown: 'Earlier English: not yet known', 'not-in-source': 'No English in the source database', 'prior-english': 'Earlier English exists', 'none-found': 'No English found in our search', 'first-known': 'First known English' };
const NOV_WORK = { 'new-ground': 'Possibly new English', access: 'Reading aid', calibration: 'AI reading test', 'data-repair': 'Data correction' };
const novSearches = (ids) => (ids || []).map((id) => NOV.searches[id]).filter(Boolean);
const noveltyBox = (queue, batch) => {
  const qd = NOV.queues[queue] || { work_type: 'new-ground', status: 'unknown' };
  const bd = NOV.batches[batch] || {};
  const st = bd.status || qd.status, wt = bd.work_type || qd.work_type;
  const ss = novSearches(bd.searches || qd.searches);
  return `<aside class="novelty"><p><b>What kind of work this is:</b> ${esc(NOV_WORK[wt])}. ${esc(NOV.work_types[wt])}</p>
  <p><b>${esc(NOV_STATUS[st])}${qd.scope && st === 'not-in-source' ? ` (${esc(qd.scope)})` : ''}.</b> ${esc(NOV.statuses[st])} ${esc(qd.note || '')}</p>
  ${ss.length ? `<p class="meta">Searched: ${ss.map((x) => `${esc(x.where)}, ${esc(x.date)}. ${esc(x.scope)} <a href="${REPO}/blob/main/${esc(x.record)}">The record</a>.`).join(' ')}</p>` : ''}
  ${bd.not_yet_searched ? `<p class="meta">Not yet searched: ${esc(bd.not_yet_searched.join('; '))}.</p>` : ''}
  <p class="meta">Know of earlier English? <a href="mailto:info@ultra-normal.com?subject=${encodeURIComponent(`Earlier English: ${batch}`)}">Tell us</a>, and we'll correct this page in public.</p></aside>`;
};
const noveltyItem = (id) => {
  const it = NOV.items[id];
  if (!it) return '';
  return `<p class="novelty-item"><b>${esc(NOV_STATUS[it.status])}.</b> ${esc(it.work || '')} ${it.prior ? it.prior.map((x) => `<a href="${esc(x.url)}">${esc(x.title)}</a> (${esc(x.where)}, ${esc(it.coverage || '')})`).join('; ') + '.' : ''} ${it.work_type ? `Kind of work: ${esc(NOV_WORK[it.work_type])}.` : ''}</p>`;
};
// Verification ladder. reviews.json: [{"item": "queue/B0001/P123456" | "read/two-bear-cubs", "status": "reviewed" | "corrected", "reviewer": "...", "date": "YYYY-MM-DD", "note": "..."}]
const REVIEWS = JSON.parse(readFileSync('reviews.json', 'utf8'));
const READERS = JSON.parse(readFileSync('data/readers.json', 'utf8'));
const AIERRORS = JSON.parse(readFileSync('data/ai-errors.json', 'utf8'));
const LADDER = [
  ['draft', 'Machine draft', 'One AI run that passed the automatic checks.'],
  ['cross', 'Two readings', 'Two runs labeled with different AI models both passed the format checks. Nobody has compared the two translations yet.'],
  ['agreed', 'Second reader agrees', 'A different AI read passages blind, then checked this draft against the Dutch and found nothing that changes the sense. Not a specialist review.'],
  ['disputed', 'Disputed', 'A second AI disputes part of this draft, with evidence. A specialist should look here first.'],
  ['reviewed', 'Reviewed', 'A named specialist has read it and signed off.'],
  ['corrected', 'Corrected', 'A specialist changed it. The change is logged.'],
];
const badge = (level, extra = '') => { const l = LADDER.find((x) => x[0] === level) || LADDER[0]; return `<span class="badge badge-${l[0]}" title="${esc(l[2])}">${esc(l[1])}${extra}</span>`; };
const reviewFor = (item) => REVIEWS.filter((r) => r.item === item).sort((a, b) => b.date.localeCompare(a.date))[0];
const levelFor = (item, models, second = []) => {
  const r = reviewFor(item); if (r) return [r.status, r];
  if (second.some((x) => x.row.verdict === 'dispute')) return ['disputed', null];
  if (second.some((x) => x.row.verdict === 'agree' || x.row.verdict === 'minor')) return ['agreed', null];
  return [new Set(models).size >= 2 ? 'cross' : 'draft', null];
};
const KIND_WORDS = { name: 'Name', number: 'Number', date: 'Date', negation: 'Negation', 'who-did-what': 'Who did what', omission: 'Left out', addition: 'Added', sense: 'Sense', transcription: 'Transcription' };
const secondHtml = (sec) => sec.map(({ rv, row }) => `<div class="second"><p><b>Second reader, ${esc(rv.model)}:</b> ${esc({ agree: 'agrees', minor: 'agrees, with small points', dispute: 'disputes part of this', 'cannot-tell': "can't judge this" }[row.verdict])}.${row.given_verdict ? ` <span class="meta">(The reviewer marked this "${esc(row.given_verdict)}"; a point about ${esc([...new Set(row.disputes.map((x) => KIND_WORDS[x.kind].toLowerCase()))].join(', '))} counts as a dispute.)</span>` : ''} ${esc(row.summary)}</p>${row.disputes.length ? `<ul>${row.disputes.map((x) => `<li><b>${esc(KIND_WORDS[x.kind] || x.kind)}.</b> Draft: <q>${esc(x.draft)}</q>. Proposed: <q>${esc(x.proposed)}</q>. ${rv.batch && /^C/.test(rv.batch) ? 'Dutch' : 'Source'}: <i>${esc(x.source || x.dutch)}</i>.${x.why ? ` ${esc(x.why)}` : ''}${x.checked_image ? ' <span class="meta">Checked against the scan.</span>' : ''}</li>`).join('')}</ul>` : ''}</div>`).join('');

const CDIR = 'packs/cape-letters';
const cBatches = JSON.parse(readFileSync(`${CDIR}/queue/batches.json`, 'utf8')).batches;
const cPages = gunzipSync(readFileSync(`${CDIR}/queue/pages.jsonl.gz`)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const cRuns = {};
for (const b of existsSync(`${CDIR}/results`) ? readdirSync(`${CDIR}/results`, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) {
  for (const r of readdirSync(`${CDIR}/results/${b.name}`, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const p = `${CDIR}/results/${b.name}/${r.name}/score.json`;
    if (existsSync(p)) (cRuns[b.name] ||= []).push(JSON.parse(readFileSync(p, 'utf8')));
  }
}
const cDone = doneOf(cRuns).length;
const cPartial = Object.keys(cRuns).length - cDone;
// Second-reader reviews: reviews/<batch>/<folder>/score.json
const cReviews = {};
for (const b of existsSync(`${CDIR}/reviews`) ? readdirSync(`${CDIR}/reviews`, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) {
  for (const r of readdirSync(`${CDIR}/reviews/${b.name}`, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const p = `${CDIR}/reviews/${b.name}/${r.name}/score.json`;
    if (existsSync(p)) (cReviews[b.name] ||= []).push(JSON.parse(readFileSync(p, 'utf8')));
  }
}
const loadReviews = (dir) => { const out = {}; for (const bd of existsSync(`${dir}/reviews`) ? readdirSync(`${dir}/reviews`, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) for (const r of readdirSync(`${dir}/reviews/${bd.name}`, { withFileTypes: true }).filter((d) => d.isDirectory())) { const p = `${dir}/reviews/${bd.name}/${r.name}/score.json`; if (existsSync(p)) (out[bd.name] ||= []).push(JSON.parse(readFileSync(p, 'utf8'))); } return out; };
const qReviews = loadReviews('packs/sumerian-queue'), eReviews = loadReviews('packs/egyptian-queue');
const secondIn = (reviews, b, key, id) => (reviews[b] || []).map((rv) => ({ rv, row: rv.rows.find((x) => x[key] === id) })).filter((x) => x.row);
const secondFor = (b, scan) => secondIn(cReviews, b, 'scan', scan);
const secondSummary = (reviews, b, dir, unit) => (reviews[b] || []).length ? `<aside class="novelty"><p><b>Second reader.</b> ${reviews[b].map((rv) => `${esc(rv.model)}, run by ${esc(rv.operator)} on ${esc(rv.date)}, checked ${esc(rv.reviews_model)}'s drafts: ${rv.agree} ${unit} agree, ${rv.minor} with small points, ${rv.dispute} disputed, ${rv['cannot-tell']} can't tell. ${rv.disputes} points raised, listed under each ${unit.replace(/s$/, '')}.`).join(' ')}</p><p class="meta">${esc(reviews[b][0].label)} <a href="${REPO}/blob/main/${dir}/SECOND-READER.md">How the check works</a>.</p></aside>` : `<aside class="novelty"><p><b>No second reader yet.</b> Have a different AI check these drafts: <a href="${REPO}/blob/main/${dir}/SECOND-READER.md">the instructions</a>.</p></aside>`;
const EDIR = 'packs/egyptian-queue';
const eBatches = JSON.parse(readFileSync(`${EDIR}/queue/batches.json`, 'utf8')).batches;
const eSents = gunzipSync(readFileSync(`${EDIR}/queue/sentences.jsonl.gz`)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const eRuns = {};
for (const b of existsSync(`${EDIR}/results`) ? readdirSync(`${EDIR}/results`, { withFileTypes: true }).filter((d) => d.isDirectory()) : []) {
  for (const r of readdirSync(`${EDIR}/results/${b.name}`, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    const p = `${EDIR}/results/${b.name}/${r.name}/score.json`;
    if (existsSync(p)) (eRuns[b.name] ||= []).push(JSON.parse(readFileSync(p, 'utf8')));
  }
}
const eDone = doneOf(eRuns).length;
const ePartial = Object.keys(eRuns).length - eDone;
const eDrafts = uniq(eRuns, 'id', (x) => (x.english || '').trim());
const yr = (y) => (y === '' || y == null ? '' : Number(y) < 0 ? `${-Number(y)} BCE` : `${y} CE`);
const eDate = (s) => (s.from && s.to && s.from !== s.to ? `${yr(s.from)} to ${yr(s.to)}` : yr(s.from || s.to));
const eDraftedIds = new Set(Object.values(eRuns).flatMap((rs) => rs.flatMap((r) => r.rows.filter((x) => (x.english || '').trim()).map((x) => x.id))));
const runEgypt = eSents.filter((s) => !eDraftedIds.has(s.id) && s.transliteration.split(' ').length >= 4 && s.transliteration.split(' ').length <= 14)
  .sort((a, b) => hash(a.id) - hash(b.id)).slice(0, 800)
  .map((s) => ({ id: s.id, phase: s.phase, date: eDate(s), label: `${s.phase}, ${eDate(s)}. Queue batch ${s.batch}.`, hieroglyphs: s.hieroglyphs, transliteration: s.transliteration, glossing: s.glossing, german: s.de }));
const MET = JSON.parse(readFileSync('data/met-egypt.json', 'utf8'));
const cReadScans = new Set(Object.values(cRuns).flatMap((rs) => rs.flatMap((r) => r.rows.filter((x) => x.status === 'read').map((x) => x.scan))));
const cRead = cReadScans.size;
const runCape = cPages.filter((p) => !cReadScans.has(p.scan) && p.lines.length >= 12 && p.lines.length <= 40)
  .sort((a, b) => hash(a.scan) - hash(b.scan)).slice(0, 500)
  .map((p) => ({ id: p.scan, label: `Inventory ${p.vol || '3998'}, scan ${p.n}. Queue batch ${p.batch}`, image: p.image || p.record, lines: p.lines.map((l) => l[1]) }));

const reads = existsSync('read') ? readdirSync('read', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => JSON.parse(readFileSync(`read/${d.name}/entry.json`, 'utf8'))).sort((a, b) => b.date.localeCompare(a.date) || (a.order || 99) - (b.order || 99)) : [];
const tagFor = (p) => (p.queue ? ' <span class="tag tag-ready">Queue open</span>' : '') + (p.pack === 'ready' ? ' <span class="tag tag-ready">Ready</span>' : p.pack ? ' <span class="tag">first packs</span>' : '');
// Banner photo: dual-licensed on Commons as CC BY-SA 3.0 and CC0; used under CC0, credited anyway.
const HERO_CREDIT = '<a href="https://commons.wikimedia.org/wiki/File:Celsus_Library,_Ephesus.jpg">The Library of Celsus, Ephesus</a>, 15 May 2010. Photo: Austrian Archaeological Institute, via Wikimedia Commons, <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. Cropped and converted to black and white.';
const SUM_UNVERIFIED = '<p class="unverified"><strong>Draft translations. Unverified.</strong> Not yet read by an Assyriologist. Every word reading is checked by code against the Sumerian dictionary&rsquo;s glosses. Whether each translation as a whole is right is for a reader of Sumerian to judge.</p>';
const UNVERIFIED = '<p class="unverified"><strong>Demo calibration run. Unverified.</strong> Not yet reviewed by an epigrapher. Every hidden word is already known, so this measures how well a model restores Latin. It is not a discovery.</p>';
problems.sort((a, b) => modeOrder.indexOf(a.mode) - modeOrder.indexOf(b.mode) || a.title.localeCompare(b.title));

const mark = (r, label) => `<span class="mark mark-${r}" title="${label}: ${WORD[r]}"><span class="sr">${label}: ${WORD[r]}</span></span>`;
const marks = (p) => `<span class="marks">${QUESTIONS.map(([k, l]) => mark(p[k].rating, l)).join('')}</span>`;

function page({ path, title, description, body, jsonld, image }) {
  const url = SITE + path;
  const full = path === '/' ? 'Unsolved Humanities: spare AI capacity for public scholarship' : `${title} | Unsolved Humanities`;
  return `<!doctype html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<script>document.documentElement.classList.remove('no-js')</script>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Unsolved Humanities">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}${image || '/og.png'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <a class="brand" href="/">Unsolved Humanities</a>
  <nav aria-label="Main"><a href="/run/" class="nav-start">Start here</a><a href="/read/">Read with us</a><a href="/scribebench/">Test your AI</a><a href="/map/">The map</a><a href="/sent-in/">Sent in</a><a href="/queue/">The queues</a><a href="/board/">The board</a><a href="/checks/">How we check</a><a href="/about/">About</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <p><a href="/news/">News</a>. <a href="https://ultra-normal.com">Support this and other Ultra-Normal missions.</a> <a href="https://ko-fi.com/ultranormal">Give on Ko-fi</a></p>
  <p>Free. ${NO_AN} <a href="/privacy/">What we store</a>. <a href="/terms/">Terms for what you send</a>. The list lives in a <a href="${REPO}">public repository</a>, and corrections are welcome. Know of an earlier English translation of anything here? Please <a href="mailto:info@ultra-normal.com?subject=${encodeURIComponent('An earlier translation')}">tell us</a>, and we'll correct the page. Questions: <a href="mailto:info@ultra-normal.com">info@ultra-normal.com</a>.</p>
</footer>
${BEACON}
</body>
</html>
`;
}

const legend = `<p class="legend">${marks({ corpus: { rating: 'yes' }, check: { rating: 'partly' }, chunk: { rating: 'no' } })} Three marks per problem: Corpus, Check, Chunk. Filled means yes, half means partly, empty means no.</p>`;

function boardTable() {
  let rows = '';
  let last = '';
  for (const p of problems) {
    if (p.mode !== last) {
      rows += `<tr class="mode-row"><th colspan="3" scope="colgroup">${MODES[p.mode][0]}</th></tr>`;
      last = p.mode;
    }
    rows += `<tr><th scope="row"><a href="/problems/${p.slug}/">${esc(p.title)}</a>${tagFor(p)}</th><td class="open">${esc(p.open.split('. ')[0].replace(/\.$/, ''))}.</td><td>${marks(p)}</td></tr>`;
  }
  return `<table class="board"><thead><tr><th scope="col">Problem</th><th scope="col">What is open</th><th scope="col">Rubric</th></tr></thead><tbody>${rows}</tbody></table>`;
}

const share = (text, url) => {
  const t = encodeURIComponent(`${text} ${url}`);
  return `<div class="share">
  <p class="card-line">${esc(text)}</p>
  <p class="share-links"><a href="https://bsky.app/intent/compose?text=${t}">Post on Bluesky</a><a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}">Post on LinkedIn</a><a href="https://twitter.com/intent/tweet?text=${t}">Post on X</a><button type="button" data-copy="${esc(`${text} ${url}`)}">Copy the sentence</button></p>
</div>`;
};
const copyScript = `<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-copy]');if(!b)return;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent='Copied'})});</script>`;

// ---------- pages ----------
const home = page({
  path: '/',
  title: 'Unsolved Humanities',
  description: 'Help put the past into English with the AI you already use: Sumerian tablets with no English in Oracc\'s data, 1600s letters from the Cape of Good Hope, Egyptian hieroglyphs, and a public list of humanities problems. Every draft is labeled and checked.',
  jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Unsolved Humanities', url: SITE, publisher: { '@type': 'Organization', name: 'Ultra-Normal LLC', url: 'https://ultra-normal.com' } },
  body: `${NEWS[0] ? `<p class="news-strip"><a href="/news/${NEWS[0].slug}/">${esc(NEWS[0].banner)} <b>Read what's in it</b></a></p>` : ''}<section class="hero">
  <div class="hero-text">
  <h1>Help put the past into English.</h1>
  <p class="lead">Archives hold more than the world's experts can ever read. Use the AI you already have to draft an English reading of a 4,000-year-old tablet, a line of hieroglyphs or a 350-year-old letter. Five minutes, no sign-up. Every draft is published with a label saying how far it's been checked.</p>
  <p class="status">${fmt(qTablets)} Sumerian tablets, ${fmt(eSents.length)} lines of Egyptian hieroglyphs and ${fmt(cPages.length)} pages of letters from the Cape of Good Hope are waiting.</p>
  <p class="status counter"><b>${fmt(UR3_TOTAL)}</b> tablets from the Ur III state are in the Oracc set. <b>${UR3_ENGLISH}</b> have English there. CDLI, the field's main database, had English for 2,163 Ur III tablets in 2022. English drafts made here so far: <b id="uh-n" data-n="${qDrafts}">${fmt(qDrafts)}</b>. <a href="/run/tablet/">Add one tonight</a>, or <a href="/map/">see the map</a>.</p>
  <script>fetch('/api/submissions?kind=tablet&limit=200').then(function(r){return r.json()}).then(function(d){var e=document.getElementById('uh-n');if(d.ok&&e)e.textContent=(Number(e.dataset.n)+d.submissions.filter(function(s){return s.status!=='wrong'}).length).toLocaleString()}).catch(function(){});</script>
  <p class="cta"><a class="btn" href="/run/">Start here</a><a class="btn btn-quiet" href="/read/">Read with us</a></p>
  </div>
  <p class="hero-credit">${HERO_CREDIT}</p>
</section>

<section class="band" id="help">
  <h2>Pick something to read</h2>
  <div class="run-cards">
    <a class="run-card" href="/scribebench/"><span class="run-tool">Chat app · about 5 minutes</span><span class="run-title">Test your AI: ScribeBench</span><span class="run-dek">Twelve hard questions on real Sumerian tablets. See whether your AI can restore a broken line, and whether it bluffs.</span></a>
    <a class="run-card" href="/scribebench/ladder/"><span class="run-tool">Browser or chat app · 5 to 30 minutes</span><span class="run-title">The Ladder: find the hidden words</span><span class="run-dek">A logic puzzle on real 4,000-year-old tablet lines. Solve it yourself or give it to your AI. Exactly one answer, checked by code.</span></a>
    <a class="run-card" href="/run/tablet/"><span class="run-tool">Chat app · about 5 minutes</span><span class="run-title">Translate one tablet</span><span class="run-dek">A clay receipt, letter or contract from about 2000 BC, with no English translation in Oracc's data.</span></a>
    <a class="run-card" href="/run/egypt/"><span class="run-tool">Chat app · about 3 minutes</span><span class="run-title">Can your AI read hieroglyphs?</span><span class="run-dek">A real sentence carved or written in ancient Egypt, checked against the Egyptologists.</span></a>
    <a class="run-card" href="/run/cape/"><span class="run-tool">Chat app · about 5 minutes</span><span class="run-title">Read a letter from the 1600s</span><span class="run-dek">A handwritten page from the Dutch East India Company's letters from the Cape of Good Hope.</span></a>
    <a class="run-card" href="/run/batch/"><span class="run-tool">Coding tool · one sentence</span><span class="run-title">Run a whole batch</span><span class="run-dek">Let Claude Code, Codex or Gemini CLI take 25 tablets or 10 letter pages from a queue.</span></a>
  </div>
  <p><b>So far:</b> ${fmt(qDone + cDone + eDone)} batches finished by volunteers. <a href="/queue/">See the queues</a>, and see <a href="/sent-in/">every result sent in</a> from people's chat apps. Every draft is checked as far as we can check it: <a href="/checks/">how we check</a>.</p>
</section>

<section class="band" id="readers">
  <h2>Do you read Sumerian, Egyptian, Latin or 17th-century Dutch?</h2>
  <p>We're looking for specialists, and students, to check what the AIs draft. Your name goes on everything you check. <a href="/specialists/">Specialists wanted</a>.</p>
</section>

<section class="band" id="found">
  <h2>What we've found</h2>
  <div class="read-grid">${reads.slice(0, 4).map((r) => `<a class="read-card" href="/read/${esc(r.slug)}/">${r.kind === 'object' ? `<img src="/images/read/thumb-${esc(r.objects[0].image)}" alt="" loading="lazy">` : `<img src="/images/read/NL-HaNA_1.04.02_3998_0015.jpg" alt="" loading="lazy">`}<span class="read-card-title">${esc(r.title)}</span><span class="read-card-dek">${esc(r.dek)}</span></a>`).join('')}</div>
  <p><a href="/read/">All of Read with us</a></p>
</section>

<section class="band" id="unsolved">
  <h2>What "unsolved" means here</h2>
  <p>A question with an answer we don't have yet. A tablet with no known translation. Two halves of a letter in two libraries. A name that appears in five ledgers and no index. The humanities are full of them, and until now nobody kept the list.</p>
</section>

<section class="band" id="rubric">
  <h2>The three questions</h2>
  <p>Every problem on the board answers the same three questions. They tell a problem a machine can help with from one it can't.</p>
  <dl class="rubric">
    ${QUESTIONS.map(([k, l, q], i) => `<div><dt>${mark(['yes', 'partly', 'no'][i] && 'yes', l)}${l}</dt><dd>${q}</dd></div>`).join('')}
  </dl>
  <p>Anyone who learns to ask them has learned how to use AI well. Most people find their own problem fails Check. That is the lesson too.</p>
</section>

<section class="band" id="modes">
  <h2>Six kinds of work</h2>
  <dl class="modes">
    ${modeOrder.map((m) => `<div><dt>${MODES[m][0]}</dt><dd>${MODES[m][1]}</dd></div>`).join('')}
  </dl>
</section>

<section class="band" id="board">
  <h2>The board</h2>
  ${legend}
  ${boardTable()}
  <p class="legend"><span class="tag tag-ready">Ready</span> means a pack is live and runs are scored. <span class="tag">first packs</span> means a pack is being built, because the data is ready for machines and the check is automatic.</p>
  <p>Problems are added only with a source for every claim. <a href="/board/">Read how the shelves work</a>, or <a href="/contribute/">add one</a>.</p>
</section>

<section class="band" id="promise">
  <h2>What we will not do</h2>
  <ul>
    <li>We make no decipherment claims. "Solved" is a word scholars award.</li>
    <li>Machine drafts are published as drafts, apart from the scholarly record.</li>
    <li>Recordings and records that belong to a community move only when that community asks.</li>
  </ul>
</section>

<section class="band" id="share">
  <h2>Tell people you're in</h2>
  ${share(CARD, SITE)}
</section>
${copyScript}`,
});

const board = page({
  path: '/board/',
  title: 'The board',
  description: `The ${problems.length} humanities problems on the board, each rated on corpus, check and chunk, with sources.`,
  body: `<section class="band first">
  <h1>The board</h1>
  <p>Pick whatever interests you. Nobody can predict what a stranger will find worth an evening, and we don't try.</p>
  <h2>Two shelves</h2>
  <dl class="modes">
    <div><dt>Ready</dt><dd>The problem has a corpus, a check and a pack. Runs on these are scored and go on the public record. ${packs.length ? `On the shelf now: ${packs.map((k) => `<a href="/packs/${k.slug}/">${esc(k.title)}</a>`).join(', ')}.` : 'Nothing is on this shelf yet.'}</dd></div>
    <div><dt>Open</dt><dd>Everything else. Anyone can work at it and post notes, labeled as exploration. Building a check for an Open problem moves it to Ready, and that is a contribution in its own right.</dd></div>
  </dl>
  <p>Problems tagged "first packs" are where we are building packs first, because the data is ready for machines and the check is automatic.</p>
  ${legend}
  ${boardTable()}
  <p>More problems are waiting for sources before they go up. <a href="/contribute/">Help us source one, or add your own.</a></p>
</section>`,
});

function problemPage(p) {
  const line = `I've signed up to donate my spare AI tokens to Unsolved Humanities. The problem I'm watching: ${p.title}.`;
  return page({
    path: `/problems/${p.slug}/`,
    title: p.title,
    description: p.open.split('. ')[0].replace(/\.$/, '') + '.',
    body: `<article class="band first problem">
  <p class="crumb"><a href="/board/">The board</a> / ${MODES[p.mode][0]}</p>
  <h1>${esc(p.title)}</h1>
  ${p.queue ? `<p class="unverified"><strong>A work queue is open.</strong> Real material is waiting for volunteers' AIs, each batch labeled with what we know about earlier English. <a href="${p.queue}">Help now</a>, with the chat app you already use.</p>` : ''}
  <p class="shelf">${p.pack === 'ready' ? `Shelf: Ready. ${packs.filter((k) => k.problem === p).map((k) => `<a href="/packs/${k.slug}/">${esc(k.title)}: live, with results.</a>`).join(' ')}` : `Shelf: Open${p.pack ? '. A pack is planned.' : '.'}`}</p>
  ${p.image ? `<figure class="plate"><img src="/images/${esc(p.image.file)}" alt="${esc(p.image.alt)}"${p.image.width ? ` width="${p.image.width}" height="${p.image.height}"` : ''}><figcaption>${esc(p.image.credit)}. ${p.image.license_url ? `<a href="${esc(p.image.license_url)}">${esc(p.image.license)}</a>` : esc(p.image.license)}. <a href="${esc(p.image.source)}">Source record</a></figcaption></figure>` : ''}
  <h2>What is open</h2>
  <p>${esc(p.open)}</p>
  ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
  <h2>The three questions</h2>
  <dl class="rubric answers">
    ${QUESTIONS.map(([k, l, q]) => `<div><dt>${mark(p[k].rating, l)}${l}: ${WORD[p[k].rating]}</dt><dd><span class="q">${q}</span> ${esc(p[k].note)}</dd></div>`).join('')}
  </dl>
  <h2>Who already works on it</h2>
  ${p.home.length ? `<ul>${p.home.map((h) => `<li><a href="${esc(h.url)}">${esc(h.name)}</a></li>`).join('')}</ul><p>Our job is to send help their way, in a form they want.</p>` : '<p>We have not listed a project yet. <a href="/contribute/">Tell us who should be here.</a></p>'}
  <h2>Sources</h2>
  <ul class="sources">${p.sources.map((s) => `<li><a href="${esc(s.url)}">${esc(s.title)}</a></li>`).join('')}</ul>
  <p class="meta">Checked ${esc(p.verified)}. <a href="${REPO}/blob/main/problems/${p.slug}.json">Correct this entry</a></p>
  <h2>Tell people</h2>
  ${share(line, `${SITE}/problems/${p.slug}/`)}
</article>
${copyScript}`,
  });
}

const contribute = page({
  path: '/contribute/',
  title: 'Contribute',
  description: 'Run a live pack with the AI plan you already pay for, correct a draft if you read the language, or add a problem to the board.',
  body: `<section class="band first">
  <h1>Contribute</h1>
  <p class="lead-small">${fmt(qTablets)} Sumerian tablets with no English translation on Oracc are waiting. If you use ChatGPT, Claude or Gemini, you can help draft one today.</p>
  <p class="unverified"><strong>Only have the chat app? That's enough.</strong> <a href="/run/tablet/">Translate one tablet at a time</a> in ChatGPT, Claude or Gemini. The batches of 25 need a coding tool such as Claude Code, Codex or Gemini CLI.</p>

  <h2>Volunteers: start here</h2>
  <p>The simplest way in is <a href="/run/">Start here</a>: translate one 4,000-year-old tablet in your chat app in about five minutes, or run a batch of 25 with a coding tool. ${fmt(qTablets)} tablets are waiting.</p>
  <p class="cta"><a class="btn" href="/run/">Start here</a></p>
  <p>The practice sets have known answers, for measuring a model before trusting it: ${packs.map((k) => `<a href="/packs/${esc(k.slug)}/">${esc(k.title)}</a>`).join(', ')}. Each pack page explains how to run it with a coding tool.</p>
  <p><b>Never hand your subscription login to any other tool, including one of ours.</b> We will never ask for it.</p>

  <h2>Read the language? Correct a draft</h2>
  <p>Every draft on <a href="/read/">Read with us</a> and every run page has a link for corrections. A single word helps. Corrections go on the record with your name.</p>

  <h2>Scholars: add or correct a problem</h2>
  <p>Each problem is one small file in a public repository. To add one:</p>
  <ol>
    <li>Copy <a href="${REPO}/blob/main/problems/_template.json">the template</a>.</li>
    <li>Say what is open, answer the three questions, and name who already works on it.</li>
    <li>Give a source for every number and every claim.</li>
    <li>Send it as a pull request, or <a href="${REPO}/issues/new?template=problem.yml">describe it in an issue</a> and we will file it for you.</li>
  </ol>
  <p>If an entry about your field is wrong, say so. Corrections go to the top of the queue.</p>

  <h2>Hear about new packs</h2>
  <p class="cta"><a class="btn btn-quiet" href="${REPO}/issues/new?template=volunteer.yml">Put me on the list</a></p>
  <p>The list uses a GitHub account for now. And the simplest help of all is telling people.</p>
  ${share(CARD, SITE)}

  <h2>Projects on the board</h2>
  <p>If we list your project and you would rather we didn't, or you want volunteers sent to you in a particular way, <a href="${REPO}/issues/new">tell us</a>.</p>
</section>
${copyScript}`,
});

// ---------- pack pages ----------
function pct(x) { return `${Math.round(x * 100)}%`; }
function packLine(k) {
  if (k.slug === 'sumerian-receipts') return sumLine(k);
  if (k.slug === 'sumerian-letters') return letLine(k);
  const r = k.runs[0];
  return r
    ? `An AI tried to restore hidden words in ${r.tasks} Roman inscriptions. ${r.model} got ${r.top1} right on the first guess. Unverified, with every miss on the record.`
    : `I'm watching the first Unsolved Humanities pack: ${k.title}.`;
}
function stats(r) { return `<ul class="stats">
    <li><b>${r.top1}/${r.tasks}</b><span>right on the first guess (${pct(r.top1_rate)})</span></li>
    <li><b>${r.top3}/${r.tasks}</b><span>right within three guesses (${pct(r.top3_rate)})</span></li>
    <li><b>${r.recalled}/${r.probe}</b><span>inscriptions recited from the catalogue number alone</span></li>
    <li><b>${r.flagged}</b><span>tasks flagged as a pack bug, kept in the score. Without them: ${r.top1_unflagged}/${r.tasks - r.flagged}</span></li>
  </ul>`; }

function packBand(k) {
  if (k.slug === 'sumerian-receipts') return sumBand(k);
  if (k.slug === 'sumerian-letters') return letBand(k);
  const r = k.runs[0];
  return `<section class="band" id="pack-${k.slug}">
  <h2>Pack: ${esc(lc1(k.title))}</h2>
  <p>One carved word is hidden in each of ${r ? r.tasks : 200} Roman inscriptions. A model gets the rest of the text and tries to give the word back. A script checks the answer against the stone.</p>
  ${r ? `${stats(r)}<p class="meta">${esc(r.model)}, ${esc(r.date)}. Demo calibration run, unverified.</p>` : ''}
  <p class="cta"><a class="btn" href="/packs/${k.slug}/">See the results</a></p>
</section>`;
}

function packPage(k) {
  if (k.slug === 'sumerian-receipts') return sumPage(k);
  if (k.slug === 'sumerian-letters') return letPage(k);
  const p = k.problem;
  const r = k.runs[0];
  const example = r?.rows.find((x) => x.rank === 1 && x.text.length < 160) || r?.rows[0];
  const url = `${SITE}/packs/${k.slug}/`;
  const tree = `${REPO}/blob/main/packs/${k.slug}`;
  return page({
    path: `/packs/${k.slug}/`,
    title: `Pack: ${k.title}`,
    description: r ? packLine(k) : `The ${k.title} pack: data, method, scorer and results.`,
    image: p.image ? `/images/${p.image.file}` : undefined,
    body: `<article class="band first problem">
  <p class="crumb"><a href="/board/">The board</a> / Ready</p>
  <h1>Restore the hidden word: ${esc(lc1(k.title))}</h1>
  ${UNVERIFIED}
  <p>Most Roman inscriptions survive broken or worn, and restoring a lost word is slow expert work. This pack tests a small, checkable version of it. One word that is carved on the stone, and read with certainty, is hidden in each inscription. The model sees the rest of the text and the word's letter count, and gives up to three guesses. A script scores them.</p>
  ${r ? `<h2>The latest run</h2>${stats(r)}<p class="meta">${esc(r.model)} in ${esc(r.agent)}, ${esc(r.date)}. ${esc(r.notes || '')}</p><p class="cta"><a class="btn" href="/packs/${k.slug}/runs/${r.run}/">Every task, every answer</a></p>` : '<p>No runs yet.</p>'}
  ${example ? `<h2>What the model sees</h2><p class="note">${esc(example.text).replace(/\[MASK:(\d+)\]/, '<mark>[$1 letters]</mark>')}</p><p class="meta">The hidden word was <b>${esc(example.answer)}</b>. <a href="${esc(example.source)}">The stone in EDH</a>.</p>` : ''}
  <h2>Why recall is on the scoreboard</h2>
  <p>This data has been public for decades, so models have likely seen it. Before seeing any task, the model is given 50 catalogue numbers alone and asked to recite each inscription. That number sits beside the score. A zero doesn't prove the model never saw the data: it can know a text without knowing its number. A stronger test is coming in the next task set.</p>
  ${p.image ? `<figure class="plate"><img src="/images/${esc(p.image.file)}" alt="${esc(p.image.alt)}"${p.image.width ? ` width="${p.image.width}" height="${p.image.height}"` : ''}><figcaption>${esc(p.image.credit)}. ${p.image.license_url ? `<a href="${esc(p.image.license_url)}">${esc(p.image.license)}</a>` : esc(p.image.license)}. <a href="${esc(p.image.source)}">Source record</a>. Not one of the inscriptions in the task set.</figcaption></figure>` : ''}
  <h2>What we know is wrong</h2>
  <ul>
    <li>7 of the 200 hidden "words" are strings of letters the editors could not interpret, such as ICOIILA. No one could restore them. They're flagged and kept in the score, and the next task set excludes them.</li>
    <li>11 texts carry the database's raw variant notation, which makes them noisy to read.</li>
    <li>A word spelled the carver's way (Ponpeius) is scored as missed when the guess has the standard spelling (Pompeius). Whether that's right is a question for an epigrapher.</li>
    <li>The answer key is public. It sits in the same repository as the tasks, and the agent is only told not to open it. So a run's score rests on the operator's word, and the recall test is the one check on it. A private answer set comes with the full protocol.</li>
    <li>This run was done by the same Claude session that built the pack. The answer key was written by script and not opened before scoring, but it is not an independent run.</li>
  </ul>
  <p><a href="${tree}/FAILURES.md">The full failure log</a>. <a href="${tree}/METHOD.md">The locked method</a>.</p>
  ${k.runs.length > 1 ? `<h2>All runs</h2><table class="results"><thead><tr><th>Date</th><th>Model</th><th>Top-1</th><th>Top-3</th><th>Recall</th></tr></thead><tbody>${k.runs.map((x) => `<tr><td>${esc(x.date)}</td><td><a href="/packs/${k.slug}/runs/${x.run}/">${esc(x.model)}</a></td><td>${x.top1}/${x.tasks}</td><td>${x.top3}/${x.tasks}</td><td>${x.recalled}/${x.probe}</td></tr>`).join('')}</tbody></table>` : ''}
  <h2>Run it with your own AI</h2>
  <p>Any model, any agent. Point it at the pack folder and tell it to follow <a href="${tree}/AGENT.md">AGENT.md</a>. It does the recall test, then the 200 tasks, then scores itself with a script. Send the run folder as a pull request, and a check rescores it before it goes on this page. Every run you send is published, labeled unverified.</p>
  <p><b>Use your AI company's own app.</b> Run the pack inside the official tool your plan comes with, such as Claude Code, Codex or Gemini CLI, with you at the keyboard. Don't hand your subscription login to any other tool, including one of ours. We will never ask for it. Each company sets its own terms, and they change, so read yours.</p>
  <p class="cta"><a class="btn" href="${REPO}/tree/main/packs/${k.slug}">Open the pack</a></p>
  <h2>The data</h2>
  <p>The <a href="https://edh.ub.uni-heidelberg.de/">Epigraphic Database Heidelberg</a>: about 81,000 Latin and bilingual inscriptions of the Roman Empire, recorded from 1993 to 2021 by the Heidelberg Academy of Sciences and Humanities and now kept by Heidelberg University Library. It is open under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, and so is everything this pack derives from it. Scholars there did the work that makes this checkable.</p>
  <h2>Tell people</h2>
  ${share(packLine(k), url)}
</article>
${copyScript}`,
  });
}

function runPage(k, r) {
  if (k.slug.startsWith('sumerian-')) return sumRun(k, r);
  const p = k.problem;
  const row = (x) => {
    const g = x.guesses.length ? x.guesses.map((w, i) => (i + 1 === x.rank ? `<span class="hit">${esc(w)}</span>` : esc(w))).join(', ') : '<span class="flag">no answer</span>';
    const res = x.flagged ? '<span class="flag">flagged</span>' : x.rank === 1 ? '<span class="hit">right</span>' : x.rank ? `<span class="hit">guess ${x.rank}</span>` : '<span class="miss">missed</span>';
    const kind = x.flagged ? 'flag' : x.rank === 1 ? 'hit' : 'miss';
    return `<tr data-kind="${kind}"><td>${x.id}</td><td class="text">${esc(x.text).replace(/\[MASK:(\d+)\]/, '<mark>[$1 letters]</mark>')}</td><td><a href="${esc(x.source)}">${esc(x.answer)}</a></td><td>${g}</td><td>${res}</td></tr>`;
  };
  return page({
    path: `/packs/${k.slug}/runs/${r.run}/`,
    title: `${r.model} on ${lc1(k.title)}`,
    description: `${r.model} restored ${r.top1} of ${r.tasks} hidden words in Roman inscriptions on the first guess. Every task and answer, unverified.`,
    image: p.image ? `/images/${p.image.file}` : undefined,
    body: `<section class="band first">
  <p class="crumb"><a href="/board/">The board</a> / <a href="/packs/${k.slug}/">${esc(k.title)}</a> / Run</p>
  <h1>${esc(r.model)}: every task, every answer</h1>
  ${UNVERIFIED}
  ${stats(r)}
  <p class="meta">${esc(r.agent)}. Operator: ${esc(r.operator)}. ${esc(r.date)}. ${esc(r.settings || '')}</p>
  <p>The hidden word is marked in gold. The answer links to the stone's record in the Epigraphic Database Heidelberg. Hits are in bold.</p>
  <p class="filter" role="group" aria-label="Show"><button type="button" data-show="all" aria-pressed="true">All ${r.tasks}</button><button type="button" data-show="hit" aria-pressed="false">Right first time ${r.rows.filter((x) => !x.flagged && x.rank === 1).length}</button><button type="button" data-show="miss" aria-pressed="false">Missed first time ${r.rows.filter((x) => !x.flagged && x.rank !== 1).length}</button><button type="button" data-show="flag" aria-pressed="false">Flagged ${r.rows.filter((x) => x.flagged).length}</button></p>
  <table class="results"><thead><tr><th>Task</th><th>What the model saw</th><th>On the stone</th><th>Guesses</th><th>Result</th></tr></thead><tbody>${r.rows.map(row).join('')}</tbody></table>
  <p><a href="${REPO}/tree/main/packs/${k.slug}/results/${r.run}">The raw run files</a>. Data derived from EDH under CC BY-SA 4.0.</p>
  <h2>Tell people</h2>
  ${share(packLine(k), `${SITE}/packs/${k.slug}/runs/${r.run}/`)}
</section>
${copyScript}
<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-show]');if(!b)return;var v=b.dataset.show;document.querySelectorAll('[data-show]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});document.querySelectorAll('tr[data-kind]').forEach(function(t){t.hidden=v!=='all'&&t.dataset.kind!==v})});</script>`,
  });
}

// ---------- Sumerian receipts pack ----------
function sumLine(k) {
  const r = k.runs[0];
  return r
    ? `An AI drafted English translations of ${r.drafts} Sumerian receipts, about 4,000 years old, that have no English translation on Oracc. ${pct(r.match_rate)} of its word readings match the Sumerian dictionary's glosses. Unverified.`
    : `I'm watching the Unsolved Humanities pack: ${k.title}.`;
}
function sumStats(r) { return `<ul class="stats">
    <li><b>${r.drafts}</b><span>English drafts of tablets with no English translation on Oracc</span></li>
    <li><b>${pct(r.match_rate)}</b><span>of ${r.words.toLocaleString('en-US')} word readings match the dictionary's glosses${r.first_rate !== r.match_rate ? ` (${pct(r.first_rate)} counting only the first meaning given)` : ', one meaning per word'}</span></li>
    <li><b>${r.by_kind.number.matched}/${r.by_kind.number.total}</b><span>numbers read right. Names: ${r.by_kind.name.matched}/${r.by_kind.name.total}. Other words: ${r.by_kind.word.matched}/${r.by_kind.word.total}</span></li>
    <li><b>${r.recalled}/${r.probe}</b><span>tablets recited from the catalogue number alone</span></li>
  </ul>`; }
const sumLines = (lines) => lines.map((ln) => `<span class="tl"><b>${esc(ln.label)}</b> ${ln.words.map(([, w]) => esc(w)).join(' ')}</span>`).join('<br>');

function sumBand(k) {
  const r = k.runs[0];
  const ex = r && r.rows.find((x) => x.id === 'S055');
  return `<section class="band" id="pack-${k.slug}">
  <h2>New pack: ${esc(lc1(k.title))}</h2>
  <p>About 4,050 years ago, scribes at Puzrish-Dagan in southern Iraq logged every sheep, goat and ox the kings of Ur received, on clay tablets, by the tens of thousands. Scholars have transliterated them, and the Sumerian dictionary glosses them word by word. Most have never been put into English. An AI just drafted a hundred.</p>
  ${r ? `${sumStats(r)}${ex ? `<blockquote class="draft"><p>${esc(ex.translation)}</p><footer>Draft of ${esc(ex.designation || ex.pid)}. <a href="${esc(ex.cdli)}">The tablet at CDLI</a>.</footer></blockquote>` : ''}<p class="meta">${esc(r.model)}, ${esc(r.date)}. Draft translations, unverified.</p>` : ''}
  <p class="cta"><a class="btn" href="/packs/${k.slug}/">Read the drafts</a></p>
</section>`;
}

function sumPage(k) {
  const p = k.problem;
  const r = k.runs[0];
  const url = `${SITE}/packs/${k.slug}/`;
  const tree = `${REPO}/blob/main/packs/${k.slug}`;
  const ex = r && r.rows.find((x) => x.id === 'S055');
  return page({
    path: `/packs/${k.slug}/`,
    title: `Pack: ${k.title}`,
    description: r ? sumLine(k) : `The ${k.title} pack: data, method, scorer and drafts.`,
    image: p.image ? `/images/${p.image.file}` : undefined,
    body: `<article class="band first problem">
  <p class="crumb"><a href="/board/">The board</a> / Ready</p>
  <h1>Put it into English: Sumerian receipts</h1>
  ${SUM_UNVERIFIED}
  <p>The kings of Ur ran a livestock center at Puzrish-Dagan, modern Drehem, around 2050 BCE. Its scribes recorded every animal that came in or went out. Tens of thousands of these receipts survive. Scholars have transliterated them, and the <a href="https://oracc.museum.upenn.edu/epsd2/">Electronic Pennsylvania Sumerian Dictionary</a> glosses every word, partly by machine. Most have no English translation anyone can read.</p>
  <p>This pack gives a model one intact tablet at a time. It glosses every word, and a script checks each gloss against the dictionary: every number, every name, every word. Then it writes an English translation. The translation is the contribution. It's published as a draft for Assyriologists to correct.</p>
  ${r ? `<h2>The first run</h2>${sumStats(r)}<p class="meta">${esc(r.model)} in ${esc(r.agent)}, ${esc(r.date)}. ${esc(r.notes || '')}</p><p class="cta"><a class="btn" href="/packs/${k.slug}/runs/${r.run}/">Read all ${r.drafts} drafts</a></p>` : '<p>No runs yet.</p>'}
  ${ex ? `<h2>One tablet</h2><p class="note tablet">${sumLines(ex.lines)}</p><blockquote class="draft"><p>${esc(ex.translation)}</p><footer>Draft of ${esc(ex.designation || ex.pid)}. ${ex.matched} of ${ex.total} word readings match the dictionary. <a href="${esc(ex.cdli)}">The tablet at CDLI</a>.</footer></blockquote>` : ''}
  <h2>What the run turned up</h2>
  <p>On four tablets, the dictionary's glosses read the word <i>du₁₁-ga</i> as the verb "to speak." On a fifth, they read it as a man named Duga. Two of the four carry his seal: "Duga, scribe, son of Lu-Ningirsu, shepherd of the stockyard." The model read Duga every time and was marked wrong six times. We think those are gloss errors, and we'll send them to the dictionary's editors as a suggestion. It's a small thing, and the kind of thing checking at scale is for.</p>
  <h2>What we know is wrong</h2>
  <ul>
    <li>Most misses are the same meaning in other words. The dictionary glosses the verb in "the city was destroyed" as "(to be) bad," so "destroyed" scores as a miss 27 times. The score is a floor.</li>
    <li>The model often gave two meanings for a word, such as "to take, seize," and the method counts either. Counting only the first meaning, the score falls from ${r ? pct(r.match_rate) : '?'} to ${r ? pct(r.first_rate) : '?'}. Both are shown.</li>
    <li>Word readings don't check the sentence. A model can read every word right and still get wrong who gave what to whom. Only a reader of Sumerian can check that.</li>
    <li>These are among the most formulaic texts in Sumerian. A good score here says little about letters, contracts or literature.</li>
    <li>"No English translation on Oracc" doesn't mean nobody has ever translated a tablet. Some may be translated in print.</li>
    <li>The answer key is public, in the same repository as the tasks, and the agent is only told not to open it. A run's score rests on the operator's word.</li>
    <li>This run was done by the same Claude session that built the pack and wrote the scorer. It is not an independent run.</li>
  </ul>
  <p><a href="${tree}/FAILURES.md">The full failure log</a>. <a href="${tree}/METHOD.md">The locked method</a>.</p>
  ${p.image ? `<figure class="plate"><img src="/images/${esc(p.image.file)}" alt="${esc(p.image.alt)}"${p.image.width ? ` width="${p.image.width}" height="${p.image.height}"` : ''}><figcaption>${esc(p.image.credit)}. ${p.image.license_url ? `<a href="${esc(p.image.license_url)}">${esc(p.image.license)}</a>` : esc(p.image.license)}. <a href="${esc(p.image.source)}">Source record</a>. An Old Assyrian letter, a later and harder kind of text, not one of the receipts in this pack.</figcaption></figure>` : ''}
  <h2>Run it with your own AI</h2>
  <p>Any model, any agent. Point it at the pack folder and tell it to follow <a href="${tree}/AGENT.md">AGENT.md</a>. It does the recall test, glosses and translates 100 tablets, and scores itself with a script. Send the run folder as a pull request, and a check rescores it before it goes on this page. A second model's drafts are the fastest way to find where the first one went wrong.</p>
  <p><b>Use your AI company's own app.</b> Run the pack inside the official tool your plan comes with, such as Claude Code, Codex or Gemini CLI, with you at the keyboard. Don't hand your subscription login to any other tool, including one of ours. We will never ask for it. Each company sets its own terms, and they change, so read yours.</p>
  <p class="cta"><a class="btn" href="${REPO}/tree/main/packs/${k.slug}">Open the pack</a></p>
  <h2>If you read Sumerian</h2>
  <p>Correct a draft. Open an issue or a pull request against the run, name the tablet, and say what's wrong. Corrections go on the record with your name, and they're the first step toward any of these drafts being worth more than a draft.</p>
  <p class="cta"><a class="btn" href="${REPO}/issues/new?title=${encodeURIComponent('Correction: Sumerian receipts, tablet S___')}">Send a correction</a></p>
  <h2>The data</h2>
  <p>The Oracc JSON export of the <a href="https://oracc.museum.upenn.edu/epsd2/admin/ur3/">ePSD2/CDLI Ur III Corpus</a>, released under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>. The transliterations come from the Cuneiform Digital Library Initiative and the Database of Neo-Sumerian Texts. The glosses are ePSD2's, built by Steve Tinney and collaborators, in part by machine. Decades of their work make a check like this possible.</p>
  <h2>Tell people</h2>
  ${share(sumLine(k), url)}
</article>
${copyScript}`,
  });
}

function sumRun(k, r) {
  const card = (x) => {
    const misses = x.words.filter((w) => !w.ok);
    const kind = misses.length ? 'miss' : 'hit';
    const table = `<table class="results"><thead><tr><th>#</th><th>Sumerian</th><th>Model's reading</th><th>Dictionary</th><th></th></tr></thead><tbody>${x.words.map((w) => `<tr><td>${w.n}</td><td>${esc(w.form)}</td><td>${esc(w.gloss)}</td><td>${esc(w.epsd2)}</td><td>${w.ok ? '<span class="hit">match</span>' : '<span class="miss">miss</span>'}</td></tr>`).join('')}</tbody></table>`;
    return `<section class="tablet-card" data-kind="${kind}" id="${x.id}">
    <h3>${x.id} · ${esc(x.designation || x.pid)}${x.genre ? ` · ${esc(x.genre === 'Legal' ? 'legal text' : 'letter')}` : ''} <span class="meta">${x.matched}/${x.total} readings match${misses.length ? `, ${misses.length} miss${misses.length > 1 ? 'es' : ''}` : ''}</span></h3>
    <p class="note tablet">${sumLines(x.lines)}</p>
    <blockquote class="draft"><p>${esc(x.translation)}</p></blockquote>
    <details><summary>Word by word</summary>${table}</details>
    <p class="meta"><a href="${esc(x.cdli)}">CDLI ${esc(x.pid)}</a> · <a href="${esc(x.oracc)}">Oracc</a> · <a href="${REPO}/issues/new?title=${encodeURIComponent(`Correction: ${k.title}, tablet ${x.id} (${x.pid})`)}">Correct this draft</a></p>
  </section>`;
  };
  const clean = r.rows.filter((x) => x.words.every((w) => w.ok)).length;
  return page({
    path: `/packs/${k.slug}/runs/${r.run}/`,
    title: `${r.model}: ${r.drafts} draft translations, ${lc1(k.title)}`,
    description: `${r.model} drafted English for ${r.drafts} Sumerian texts (${lc1(k.title)}). ${pct(r.match_rate)} of word readings match the Sumerian dictionary. Every draft, unverified.`,
    image: k.problem.image ? `/images/${k.problem.image.file}` : undefined,
    body: `<section class="band first">
  <p class="crumb"><a href="/board/">The board</a> / <a href="/packs/${k.slug}/">${esc(k.title)}</a> / Run</p>
  <h1>${esc(r.model)}: ${r.drafts} draft translations</h1>
  ${SUM_UNVERIFIED}
  ${sumStats(r)}
  <p class="meta">${esc(r.agent)}. Operator: ${esc(r.operator)}. ${esc(r.date)}. ${esc(r.settings || '')}</p>
  <p class="filter" role="group" aria-label="Show"><button type="button" data-show="all" aria-pressed="true">All ${r.drafts}</button><button type="button" data-show="hit" aria-pressed="false">Every reading matches ${clean}</button><button type="button" data-show="miss" aria-pressed="false">At least one miss ${r.drafts - clean}</button></p>
  ${r.rows.map(card).join('\n')}
  <p><a href="${REPO}/tree/main/packs/${k.slug}/results/${r.run}">The raw run files</a>. Tablet data from the Oracc export of the ePSD2/CDLI Ur III Corpus, CC0. Drafts CC BY 4.0.</p>
  <h2>Tell people</h2>
  ${share(packLine(k), `${SITE}/packs/${k.slug}/runs/${r.run}/`)}
</section>
${copyScript}
<script>document.addEventListener('click',function(e){var b=e.target.closest('[data-show]');if(!b)return;var v=b.dataset.show;document.querySelectorAll('[data-show]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});document.querySelectorAll('[data-kind]').forEach(function(t){if(t.tagName==='BUTTON')return;t.hidden=v!=='all'&&t.dataset.kind!==v})});</script>`,
  });
}

// ---------- Sumerian letters pack ----------
function letLine(k) {
  const r = k.runs[0];
  return r
    ? `An AI drafted English for ${r.drafts} Sumerian letters and legal records, about 4,000 years old, with no English translation on Oracc: lawsuits, loans at 20% interest, people sold for a few shekels. ${pct(r.match_rate)} of its word readings match the Sumerian dictionary. Unverified.`
    : `I'm watching the Unsolved Humanities pack: ${k.title}.`;
}
function quote(x, note) { return `<blockquote class="draft"><p>${esc(x.translation)}</p><footer>Draft of ${esc(x.designation || x.pid)}${note ? `. ${note}` : ''}. <a href="${esc(x.cdli)}">The tablet at CDLI</a>.</footer></blockquote>`; }
function letBand(k) {
  const r = k.runs[0];
  const ex = r && r.rows.find((x) => x.id === 'L033');
  return `<section class="band" id="pack-${k.slug}">
  <h2>New pack: ${esc(lc1(k.title))}</h2>
  <p>Officials of the kingdom of Ur wrote short, impatient letters to each other. Courts recorded lawsuits, loans and the sale of people. Scholars have transliterated and glossed them. An AI just drafted English for sixty, harder texts than the receipts, with the misses on the record.</p>
  ${r ? `${sumStats(r)}${ex ? quote(ex) : ''}<p class="meta">${esc(r.model)}, ${esc(r.date)}. Draft translations, unverified.</p>` : ''}
  <p class="cta"><a class="btn" href="/packs/${k.slug}/">Read the drafts</a></p>
</section>`;
}
function letPage(k) {
  const p = k.problem;
  const r = k.runs[0];
  const tree = `${REPO}/blob/main/packs/${k.slug}`;
  const pick = (id) => r && r.rows.find((x) => x.id === id);
  return page({
    path: `/packs/${k.slug}/`,
    title: `Pack: ${k.title}`,
    description: r ? letLine(k) : `The ${k.title} pack: data, method, scorer and drafts.`,
    image: p.image ? `/images/${p.image.file}` : undefined,
    body: `<article class="band first problem">
  <p class="crumb"><a href="/board/">The board</a> / Ready</p>
  <h1>Put it into English: Sumerian letters and lawsuits</h1>
  ${SUM_UNVERIFIED}
  <p>The <a href="/packs/sumerian-receipts/">receipts pack</a> showed a model can read the most formulaic Sumerian there is. This one is harder. Its texts are letters between officials of the kingdom of Ur and records from its courts, about 2100 to 2000 BCE, from Umma, Girsu, Nippur and elsewhere. They have people in them, and things go wrong in them.</p>
  <p>Each text is intact and glossed word by word in the <a href="https://oracc.museum.upenn.edu/epsd2/">Electronic Pennsylvania Sumerian Dictionary</a>. The model glosses every word, one meaning only, and a script checks each against the dictionary. Then it writes an English draft for Assyriologists to correct.</p>
  ${r ? `<h2>The first run</h2>${sumStats(r)}<p class="meta">${esc(r.model)} in ${esc(r.agent)}, ${esc(r.date)}. ${esc(r.notes || '')}</p><p class="cta"><a class="btn" href="/packs/${k.slug}/runs/${r.run}/">Read all ${r.drafts} drafts</a></p>` : '<p>No runs yet.</p>'}
  <h2>Six drafts worth reading</h2>
  ${pick('L018') ? `<h3>A slave woman's son, sold for one shekel</h3>${quote(pick('L018'), 'The model may have misread who Dingira is: possibly a goddess, not a woman')}` : ''}
  ${pick('L009') ? `<h3>A loan with a penalty for late payment</h3>${quote(pick('L009'), 'Miss the deadline and the debt doubles')}` : ''}
  ${pick('L051') ? `<h3>Who didn't show up for work</h3>${quote(pick('L051'))}` : ''}
  ${pick('L055') ? `<h3>Wages paid up front, with a penalty for quitting</h3>${quote(pick('L055'))}` : ''}
  ${pick('L047') ? `<h3>Robbery in the forest</h3>${quote(pick('L047'))}` : ''}
  ${pick('L048') ? `<h3>Put the tablets in my basket</h3>${quote(pick('L048'))}` : ''}
  <h2>What the run turned up in the dictionary</h2>
  <p>In 15 places, the dictionary's automatic tagging labels an ordinary word as an unidentified name. The most striking is <i>he₂-na-ab-šum₂</i>, "let him give it," one of the commonest phrases in these letters, tagged in places as a person. "My brother" and "they will pay" get the same treatment. One witness, Adaga son of A'abbamu, is glossed as "irrigation ditch." And Duga, the scribe whose seal we met in the receipts, is again glossed as the verb "to speak." These are suggestions for the dictionary's editors, not corrections we've made.</p>
  <h2>What we know is wrong</h2>
  <ul>
    <li>A bug in our scorer treated "and" and "to be" as filler, so 16 correct readings scored as misses. Fixed, the score would be 82%. The published score stays as the locked method computed it.</li>
    <li>In one letter (L025), the model read three kinds of farm worker as people's names. That draft is wrong.</li>
    <li>Most other misses are the same meaning in other words: "before" for the word the dictionary glosses as "face," in every witness list.</li>
    <li>Drafts marked [?] are guesses. In letters and lawsuits, who did what to whom is the whole point, and only a reader of Sumerian can check it.</li>
    <li>Only intact texts are here. Short, well-preserved texts are easier than the corpus as a whole.</li>
    <li>The same Claude session ran the receipts pack first and had seen its misses. That can only have helped. It is not an independent run, and the answer key is public in the repository.</li>
  </ul>
  <p><a href="${tree}/FAILURES.md">The full failure log</a>. <a href="${tree}/METHOD.md">The locked method</a>.</p>
  <h2>Run it, or correct it</h2>
  <p>Any model, any agent: point it at the pack folder and tell it to follow <a href="${tree}/AGENT.md">AGENT.md</a>. Use your AI company's own app, with you at the keyboard, and never hand your login to another tool. If you read Sumerian, every draft has a link to send a correction, and corrections go on the record with your name.</p>
  <p class="cta"><a class="btn" href="${REPO}/tree/main/packs/${k.slug}">Open the pack</a></p>
  <h2>The data</h2>
  <p>The Oracc JSON export of the <a href="https://oracc.museum.upenn.edu/epsd2/admin/ur3/">ePSD2/CDLI Ur III Corpus</a>, released under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>: the 729 letters and 472 legal texts it catalogues, of which 126 are fully intact and fully glossed. Transliterations from the Cuneiform Digital Library Initiative and the Database of Neo-Sumerian Texts; glosses by ePSD2.</p>
  <h2>Tell people</h2>
  ${share(letLine(k), `${SITE}/packs/${k.slug}/`)}
</article>
${copyScript}`,
  });
}

const about = page({
  path: '/about/',
  title: 'About',
  description: 'What Unsolved Humanities is, how it works, why it works, and what it is for: more of the human record read, by more people, with every claim open to checking.',
  body: `<section class="band first about">
  <h1>About</h1>
  <h2>In plain words</h2>
  <p class="lead-small">Museums and archives hold millions of old documents that few people alive can read: clay receipts from ancient Iraq, letters from Dutch trading posts, Latin carved on broken stone. There aren't enough experts in the world to read them all. At the pace we're going, most never will be.</p>
  <p>At the same time, millions of people now pay for an AI assistant every month, and many have capacity to spare.</p>
  <p>Unsolved Humanities connects the two. We prepare small, checkable batches of real archive material. Volunteers run them through the AI they already pay for. We publish what comes back, labeled honestly, so scholars can check it and everyone else can read it.</p>
  <p>In its first weeks the project has turned up <a href="/read/two-bear-cubs/">a receipt for two bear cubs</a>, <a href="/read/who-didnt-show-up/">a 4,000-year-old attendance sheet</a> naming ten workers who didn't come in, and <a href="/read/voc-cape-1664/">a 1664 letter from the Cape of Good Hope</a> about seven people bought for copper and coral. Each is online with a photo of the original, the full text and an English draft, for anyone to read.</p>

  <h2>How it works</h2>
  <ol class="steps">
    <li><b>We pick a problem.</b> <a href="/board/">The board</a> lists open problems in the humanities, from undeciphered scripts to archives too big to read, and says which ones are ready for volunteers.</li>
    <li><b>We build a pack.</b> A pack is a batch of real texts with instructions, an answer key where one exists, and a scoring script. Some packs use material scholars have already read, so we can measure the AI before trusting it with material they haven't.</li>
    <li><b>Volunteers run it.</b> Anyone with Claude, ChatGPT or Gemini can open a pack in the app they already use. Nobody hands over a password. We will never ask for one.</li>
    <li><b>Code scores it, then people read it.</b> Results are scored automatically and published with every raw file, failures included. Each stays labeled <i>unverified</i> until a specialist has read it.</li>
    <li><b>The best of it goes public.</b> Texts worth sitting with go on <a href="/read/">Read with us</a>, with the object, the text and a translation. Possible errors in scholarly databases go on our <a href="/notes/">notes for editors</a>, sent in batches.</li>
  </ol>

  <h2>Why it works</h2>
  <ul class="why">
    <li><b>The pages are already there.</b> Museums and archives have photographed and transcribed millions of documents and released them freely. What's missing is readers, not access.</li>
    <li><b>AI is good at the first pass, not the last word.</b> It can read old scripts, sort, and draft a translation, fast. It also gets things wrong. Asked to restore hidden words in 200 Latin inscriptions, our first test run got 91 right on its first guess. So we measure it, and we label everything.</li>
    <li><b>Checking is built in.</b> Answer keys, memory checks to catch a model that has simply memorized a text, public failure logs, and an invitation to specialists on every page.</li>
    <li><b>It costs almost nothing.</b> The computing comes from subscriptions people already pay for.</li>
    <li><b>Small pieces add up.</b> No volunteer reads an archive. A thousand volunteers running one batch each can.</li>
  </ul>

  <h2>What it's for</h2>
  <p>The written record is how we know the people who came before us: what they ate, owed, feared and prayed for, and whose names they wrote down. Much of it has no translation that we know of. Much of it is by and about people history otherwise forgot: a worker who missed a shift, a shepherd behind on his sheep, a boy who left in the night with five deserters. Reading them is a way of paying attention.</p>
  <p>AI is changing how people find and trust knowledge. It needs a social license to operate, and it won't earn one through promises. It earns one through public goods that people can see, check and take part in. Opening little-read archives to everyone, carefully and in public, is one of the best uses we know for this technology.</p>
  <p><b>The goal: more of the human record read, by more people, with every claim open to checking.</b></p>
  <h2>Who runs it</h2>
  <p>Unsolved Humanities is a project of <a href="https://ultra-normal.com">Ultra-Normal LLC</a>, founded by Justin Neuman, who teaches literary studies at Eugene Lang College, The New School. It is free, with no ads${CF_TOKEN ? ', no cookies and no tracking across sites' : ' and no tracking'}. Write to us at <a href="mailto:info@ultra-normal.com">info@ultra-normal.com</a>.</p>
  <h2>What is open and what is closed</h2>
  <p>Everything in Unsolved Humanities is public: the list, the queues, the drafts, the runs and the failures. <a href="/checks/">How we check the work</a>.</p>
  <h2>How it is built</h2>
  <p>AI assistants built this site and the first pack, working under one person's direction. We say so because the project asks for trust. Every claim on a problem page carries a source, and every result carries its raw files. No scholar has reviewed the entries or the results yet. When one does, we will say who and what they found.</p>
  <h2>How results are labeled</h2>
  <ul>
    <li><b>Unverified</b> means scored by code and not yet read by a scholar. Every result starts here.</li>
    <li><b>Calibration</b> means the answers were already known. It measures a model. It discovers nothing.</li>
    <li><b>Solved</b> is a word scholars award. We don't use it.</li>
  </ul>
  <p>Failures stay on the record. Each pack keeps a public log of what went wrong.</p>
  <h2>Where the images come from</h2>
  <p>Problem pages show real objects from open-access collections, with the holder, the license and a link to the source record. No image is generated. Most of these collections are in the United States and Europe. The objects come from Iraq, Iran, Egypt, Crete, Peru, Tibet and elsewhere. That history is part of why so much of this material is little read, and we would rather say it than leave it out.</p>
  <h2>If we list your project</h2>
  <p>Projects on the board did the work that makes any of this possible. If we have described yours wrongly, or you would rather not be listed, <a href="${REPO}/issues/new">tell us</a> and we will fix it first.</p>
  <h2>Licenses</h2>
  <p>Code is MIT. Problem entries and site text are <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Anything built from the Epigraphic Database Heidelberg is <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>, as its license requires. The banner photo of the Library of Celsus is by the Austrian Archaeological Institute, released to the public domain (CC0) on Wikimedia Commons. The Sumerian tablet data comes from Oracc under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.</p>
</section>`,
});

const scribebench = page({
  path: '/scribebench/',
  title: 'ScribeBench',
  description: 'ScribeBench is a benchmark in development: a test of how well AI models read, restore and translate the written record, built from humanities archives.',
  body: `<section class="band first">
  <h1>ScribeBench</h1>
  <p class="unverified"><strong>In development.</strong> No private test set exists yet, and no scores here are official. What you can see today is a demo.</p>
  <p>ScribeBench is a test for AI models, built from the written record: inscriptions, tablets, papyri and archives. It asks whether a model can do what a trained reader does. Restore a missing word. Translate a line. Date a text. Join two fragments.</p>
  <h2>Why a second project</h2>
  <p>Unsolved Humanities is for volunteers, and everything in it is public. A benchmark is for the people who build AI models, and it only works if the questions are secret. A model that has seen the answers isn't being tested. So ScribeBench will keep its test questions and answer keys private. The same people run both, and we would rather say plainly which one is open and which one is closed.</p>
  <h2>What will be public, and what won't</h2>
  <dl class="modes">
    <div><dt>Public</dt><dd>The method. The scoring code. A practice set. The scoreboard, with a memory check beside every score.</dd></div>
    <div><dt>Private</dt><dd>The test questions and their answers. We run the models ourselves, so the questions never leave our hands.</dd></div>
  </dl>
  <h2>The demo</h2>
  <p>The first practice set is live: 200 Roman inscriptions, each with one carved word hidden. One model has taken it, and every answer is on the record, labeled unverified.</p>
  <p class="cta"><a class="btn" href="/packs/latin-inscriptions/">See the practice set and the first run</a></p>
  <h2>What a score will mean</h2>
  <ul>
    <li><b>Accuracy</b> on questions with answers scholars agree on.</li>
    <li><b>A memory check.</b> Each model is first asked to recite the source texts cold. A high score with high recall is memory, and we will say so.</li>
    <li><b>A human baseline.</b> A score means little until a trained reader's score sits beside it. We don't have one yet.</li>
  </ul>
  <h2>If you build models, or read old texts for a living</h2>
  <p>We are looking for scholars to tell us what a fair test looks like in their field, and for developers who want hard tasks. <a href="${REPO}/issues/new">Start a conversation</a>.</p>
</section>`,
});

const finds = JSON.parse(readFileSync('finds.json', 'utf8'));
for (const f of finds) for (const k of ['slug', 'date', 'kind', 'pack', 'headline', 'story', 'status', 'share']) if (!f[k]) throw new Error(`finds.json: ${f.slug || '?'} is missing ${k}`);
const findsPage = page({
  path: '/finds/',
  title: 'From the runs',
  description: 'Odd, surprising and useful things turned up by AI runs on humanities problems. Every one is unverified until a specialist says otherwise.',
  body: `<section class="band first">
  <h1>From the runs</h1>
  <p class="lead-small">Things the runs turned up: a scribe hiding in a dictionary, a stonecutter's spelling, a line about envy. Some may be useful to scholars. Some are just good stories.</p>
  <p class="unverified"><strong>Every item is unverified</strong> until a specialist checks it. We'd rather post the interesting thing with its doubts attached than wait.</p>
  ${finds.map((f) => {
    const url = `${SITE}/finds/#${f.slug}`;
    return `<article class="find" id="${esc(f.slug)}">
    <p class="find-kind">${esc(f.kind)}</p>
    <h2>${esc(f.headline)}</h2>
    <p>${esc(f.story)}</p>
    ${f.evidence ? `<p class="meta">${esc(f.evidence)} <a href="/packs/${esc(f.pack)}/">From the pack</a>. <a href="${REPO}/blob/main/packs/${esc(f.pack)}/FAILURES.md">The full log</a>.</p>` : ''}
    <p class="meta"><b>Status:</b> ${esc(f.status)}</p>
    ${share(f.share, url)}
  </article>`;
  }).join('\n')}
  <p>Things that look like errors in someone else's database go on our <a href="/notes/">notes for editors</a>, which we send in batches.</p>
  <h2>Found something?</h2>
  <p>If a run of yours turns up something odd, or you're a specialist and one of these is wrong, <a href="${REPO}/issues/new">tell us</a>. Corrections get posted here too.</p>
</section>
${copyScript}`,
});

const notes = JSON.parse(readFileSync('notes.json', 'utf8'));
const noteCount = notes.reduce((n, b) => n + b.items.length, 0);
const notesPage = page({
  path: '/notes/',
  title: 'Notes for editors',
  description: 'Possible errors our runs have found in the scholarly databases we build on, collected and sent to their editors in batches.',
  body: `<section class="band first">
  <h1>Notes for editors</h1>
  <p class="lead-small">Sometimes a run turns up what looks like an error in a database we build on. We don't correct anyone's data. We collect the notes here, check them, and send them to each database's editors in batches, so nobody gets a stream of emails from strangers.</p>
  <p class="unverified"><strong>${noteCount} ${noteCount === 1 ? 'note' : 'notes'}, none sent yet.</strong> Each is our suggestion, not a correction. The editors decide.</p>
  ${notes.map((b) => `<article class="find">
    <p class="find-kind">${esc(b.status)}</p>
    <h2><a href="${esc(b.url)}">${esc(b.source)}</a></h2>
    <ol>${b.items.map((i) => `<li id="${esc(i.slug)}"><b>${esc(i.title)}.</b> ${esc(i.detail)} <span class="meta"><a href="/packs/${esc(i.pack)}/">From the pack</a>${i.find ? `. <a href="/finds/#${esc(i.find)}">The story</a>` : ''}.</span></li>`).join('')}</ol>
  </article>`).join('\n')}
  <h2>If you edit one of these databases</h2>
  <p>You don't have to wait for the batch. <a href="${REPO}/issues/new">Tell us</a> if a note is wrong, and we'll mark it here.</p>
</section>`,
});

// Read with us: one entry per folder in read/, each with entry.json and the run's files.
const NA_VIEW = (id) => { const [, inv] = id.match(/_(\d+)_\d+$/) || []; return `https://www.nationaalarchief.nl/onderzoeken/archief/1.04.02/invnr/${inv}/file/${id}`; };

const objectPage = (r) => {
  const base = `/read/${r.slug}/`;
  const issue = `${REPO}/issues/new?title=${encodeURIComponent(`Reading: ${r.title}`)}`;
  const one = (o) => `<section class="tablet-read">
    <figure class="scan tablet-photo"><a href="/images/read/${esc(o.image)}"><img src="/images/read/${esc(o.image)}" alt="${esc(r.share.alt)}" loading="lazy"></a>
      <figcaption><b>${esc(o.museum_no)}</b>, Yale Babylonian Collection. ${o.size ? esc(o.size) + ' ' : ''}<span class="meta">${esc(o.credit)} <a href="${esc(o.record)}">Museum record</a>. <a href="https://cdli.earth/${esc(o.cdli)}">CDLI ${esc(o.cdli)}</a>.</span></figcaption></figure>
    <div class="tablet-text">
      <p class="meta"><b>Date:</b> ${esc(o.date)}</p>
      ${o.sides.map(([side, lines]) => `<h3>${esc(side)}</h3><table class="lines-table"><thead><tr><th scope="col">Line</th><th scope="col">Sumerian</th><th scope="col">English</th></tr></thead><tbody>${lines.map((l) => `<tr><td>${esc(l.label)}</td><td class="translit" lang="sux">${esc(l.translit)}</td><td>${esc(l.english)}${l.note ? ` <span class="meta">${esc(l.note)}</span>` : ''}</td></tr>`).join('')}</tbody></table>`).join('')}
    </div></section>`;
  return [base, page({
    path: base, title: r.title, description: r.description, image: `/images/read/og-${r.slug}.jpg`,
    body: `<article class="band first read">
  <p class="find-kind"><a href="/read/">Read with us</a></p>
  <h1>${esc(r.title)}</h1>
  <p class="lead-small">${esc(r.dek)}</p>
  <p class="unverified">${(() => { const [lv, rv] = levelFor(`read/${r.slug}`, []); return badge(lv, rv ? `: ${esc(rv.reviewer)}` : ''); })()} <strong>${esc(r.disclosure.split('. ')[0])}.</strong> ${esc(r.disclosure.split('. ').slice(1).join('. '))} <a href="/checks/">How we check</a>.</p>
  ${r.objects.map(one).join('')}
  <h2>What it means</h2>
  ${r.explain.map((p) => `<p>${esc(p)}</p>`).join('')}
  <h2>The people in it</h2>
  <ul class="people">${r.people.map(([n, d]) => `<li><b>${esc(n)}.</b> ${esc(d)}</li>`).join('')}</ul>
  ${r.checked.length ? `<h2>What we checked</h2>${r.checked.map(([t, s, u]) => `<p>${esc(t)} <span class="meta"><a href="${esc(u)}">${esc(s)}</a>.</span></p>`).join('')}` : ''}
  ${r.open.length ? `<h2>What we don't know yet</h2><ul>${r.open.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}
  <h2>If you read Sumerian</h2>
  <p>We'd be grateful for your eyes. <a href="${issue}">Leave a reading</a>, even a single word, and we'll post it here with your name if you want credit.</p>
  <p class="meta">Transliteration: Oracc, ePSD2 Ur III corpus, CC0. Photographs: Yale Peabody Museum, Yale Babylonian Collection, CC0. Draft translation: Unsolved Humanities.</p>
  ${share(r.share.short, SITE + base)}
</article>`,
  })];
};
const readPages = reads.map((r) => {
  if (r.kind === 'object') return objectPage(r);
  const scanFig = (sc) => {
    const img = `images/read/${sc.id}.jpg`;
    const view = NA_VIEW(sc.id);
    const pic = existsSync(`static/${img}`)
      ? `<a href="${view}"><img src="/${img}" alt="Scan ${esc(sc.id)}: a handwritten page in 17th-century Dutch" loading="lazy"></a>`
      : `<a class="scan-slot" href="${view}"><span>View this page at the Nationaal Archief</span></a>`;
    return `<figure class="scan">${pic}<figcaption>${esc(sc.caption)} <span class="meta">Scan ${esc(sc.id.split('_').pop())}. <a href="${view}">Find it at the Nationaal Archief</a>.</span></figcaption></figure>`;
  };
  const base = `/read/${r.slug}/`;
  const issue = `${REPO}/issues/new?title=${encodeURIComponent(`Reading: ${r.title}`)}`;
  return [base, page({
    path: base,
    title: r.title,
    description: r.description,
    body: `<article class="band first read">
  <p class="find-kind"><a href="/read/">Read with us</a></p>
  <h1>${esc(r.title)}</h1>
  <p class="lead-small">${esc(r.dek)}</p>
  <p class="unverified">${(() => { const [lv, rv] = levelFor(`read/${r.slug}`, []); return badge(lv, rv ? `: ${esc(rv.reviewer)}` : ''); })()} <strong>${esc(r.disclosure.split('. ')[0])}.</strong> ${esc(r.disclosure.split('. ').slice(1).join('. '))} <a href="/checks/">How we check</a>.</p>
  <div class="scans">${r.scans.map(scanFig).join('')}</div>
  <h2>What the letter says</h2>
  ${r.parts.map((pt) => `<h3>${esc(pt.heading)}</h3>${pt.paras.map((p) => `<p>${esc(p)}</p>`).join('')}`).join('')}
  <h2>In their words</h2>
  <p class="meta">The Dutch is the model's corrected reading of the machine transcription. The English is our draft.</p>
  <dl class="lines">${r.lines.map((l) => `<div><dt lang="nl">${esc(l.dutch)}</dt><dd>${esc(l.english)}${l.note ? ` <span class="meta">${esc(l.note)}</span>` : ''} <span class="meta">Scan ${esc(l.scan)}.</span></dd></div>`).join('')}</dl>
  <h2>The people in it</h2>
  <ul class="people">${r.people.map((p) => `<li><b>${esc(p.name)}.</b> ${esc(p.note)}</li>`).join('')}</ul>
  <h2>What we checked</h2>
  ${r.checked.map((c) => `<p>${esc(c.text)} <span class="meta">${c.sources.map(([t, u]) => `<a href="${esc(u)}">${esc(t)}</a>`).join('; ')}.</span></p>`).join('')}
  <h2>What we don't know yet</h2>
  <ul>${r.open.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
  <h2>If you read 17th-century Dutch</h2>
  <p>We'd be grateful for your eyes on any of these. <a href="${issue}">Leave a reading</a>, even a single word, and we'll post it here with your name if you want credit. </p>
  <h2>Read it yourself</h2>
  <p>Every page is free to view at the Nationaal Archief, starting with <a href="${NA_VIEW(r.scans[0].id)}">the first page of this letter</a>. Run your own AI on the scans and see what it reads. The model's full output, batch by batch: ${r.files.map(([t, f]) => `<a href="${base}${f}">${esc(t)}</a>`).join(', ')}.</p>
  <p class="meta">${esc(r.source.label)}. ${esc(r.source.license)}</p>
</article>`,
  })];
});
const readIndex = page({
  path: '/read/',
  title: 'Read with us',
  description: 'Old documents, read with AI and shown with the scans, so anyone can stand a little closer to history. Every reading is labeled for what it is.',
  body: `<section class="band first">
  <h1>Read with us</h1>
  <p class="lead-small">Some of what our runs read is worth sitting with: a letter, a receipt, a list of names. Here we show the page itself, what it says, and who is in it, so anyone can stand a little closer to the people who wrote it and the people it was written about.</p>
  <aside class="welcome"><h2>Welcome, Alex Johnson</h2><p>Our first reader. On the first night the Egyptian page was live, Alex, a Yale undergraduate who studies ancient Egyptian hieroglyphics, tried it, caught ChatGPT misreading a line of hieroglyphs (it took ꜥḥꜥ.n, "then," for "stood"), and sent in the correction. That's exactly how this is meant to work: the AI drafts, people who know the language check, and everyone gets credit. <a href="/checks/">See where the AIs go wrong</a>. Know an ancient language? <a href="/specialists/">Join Alex</a>.</p></aside>
  <p class="unverified"><strong>Always labeled.</strong> Each reading says who read it, what we checked, and what no specialist has confirmed yet. Specialists are invited to correct us on the page.</p>
  <div class="read-grid">${reads.map((r) => `<a class="read-card" href="/read/${esc(r.slug)}/">${r.kind === 'object' ? `<img src="/images/read/thumb-${esc(r.objects[0].image)}" alt="" loading="lazy">` : `<img src="/images/read/NL-HaNA_1.04.02_3998_0015.jpg" alt="" loading="lazy">`}<span class="read-card-title">${esc(r.title)}</span><span class="read-card-dek">${esc(r.dek)}</span></a>`).join('')}</div>
</section>`,
});



const trialBlock = (kind, src, intro) => `<div id="trial" class="trial" data-kind="${kind}" data-src="${src}">
  ${intro}
  <noscript><p class="unverified">This activity needs JavaScript, which seems to be off or blocked. The rest of the site works without it.</p></noscript>
  <h2><span class="stepno">1</span> Here's your ${kind === 'latin' ? 'inscription' : kind === 'cape' ? 'page' : kind === 'egypt' ? 'sentence' : 'tablet'}</h2>
  <p class="meta t-id"></p>
  <div class="t-text">Loading…</div>
  <p class="needs-js"><button type="button" class="btn btn-quiet t-next">Give me a different one</button></p>
  <h2><span class="stepno">2</span> Copy the prompt</h2>
  <p>This copies everything your AI needs: what to do, and the text itself.</p>
  <p class="needs-js"><button type="button" class="btn t-copy">Copy the prompt</button> <span class="meta copy-msg" role="status"></span></p>
  <details><summary>See the prompt</summary><textarea class="t-prompt" rows="12" readonly></textarea></details>
  <h2><span class="stepno">3</span> Paste it into your chat app</h2>
  <p>Open <a href="https://claude.ai/new">Claude</a>, <a href="https://chatgpt.com/">ChatGPT</a> or <a href="https://gemini.google.com/">Gemini</a> in another tab, paste, and send. Then copy the whole answer.</p>
  <h2><span class="stepno">4</span> Paste the answer here</h2>
  <label for="t-app">Which app and model did you use? <span class="meta">For example, ChatGPT 5 or Claude Opus. Optional.</span></label>
  <input id="t-app" class="t-app" type="text" autocomplete="off">
  <label for="t-answer">Your AI's answer</label>
  <textarea id="t-answer" class="t-answer" rows="8"></textarea>
  <p class="needs-js"><button type="button" class="btn t-check">${kind === 'latin' ? 'Check the answer' : kind === 'cape' ? 'Show me how to check it' : kind === 'egypt' ? 'Show me the experts\' version' : 'Compare with the dictionary'}</button> <span class="meta t-count"></span></p>
  <div class="t-result" hidden></div>
</div>
<script src="/js/copy.js" defer></script>
<script src="/js/trial.js" defer></script>`;

const runHub = page({
  path: '/run/',
  title: 'Start here',
  description: `Help put the past into English with the AI you already use. Translate a 4,000-year-old tablet in your chat app in five minutes, or run a batch of 25 with a coding tool. ${fmt(qTablets)} tablets are waiting.`,
  body: `<section class="band first">
  <h1>Start here</h1>
  <p class="lead-small">There are ${fmt(qTablets)} Sumerian clay tablets with no English translation on Oracc, ${fmt(eSents.length)} lines of Egyptian hieroglyphs waiting for an English reading, and ${fmt(cPages.length)} pages of 1600s letters and papers from the Cape of Good Hope, most with no full English that we've found. Your AI can help. Pick what fits the tool you have.</p>
  <div class="run-cards">
    <a class="run-card" href="/run/tablet/"><span class="run-tool">Chat app · about 5 minutes</span><span class="run-title">Translate one tablet</span><span class="run-dek">Copy a tablet into ChatGPT, Claude or Gemini, paste the answer back, and compare it with the dictionary. Send it to us and it becomes a new draft.</span></a>
    <a class="run-card" href="/run/egypt/"><span class="run-tool">Chat app · about 3 minutes</span><span class="run-title">Can your AI read hieroglyphs?</span><span class="run-dek">A real sentence from ancient Egypt. Your AI puts it into English, then checks itself against the Egyptologists.</span></a>
    <a class="run-card" href="/run/cape/"><span class="run-tool">Chat app · about 5 minutes</span><span class="run-title">Read a letter from the 1600s</span><span class="run-dek">A handwritten page from the Dutch East India Company's letters from the Cape. Your AI translates it; you check it against the scan.</span></a>
    <a class="run-card" href="/run/batch/"><span class="run-tool">Coding tool · one sentence to start</span><span class="run-title">Run a whole batch</span><span class="run-dek">In Claude Code, Codex or Gemini CLI, your AI takes 25 tablets, 25 lines of hieroglyphs or 10 letter pages from a queue, translates them, checks itself, and sends them back.</span></a>
    <a class="run-card" href="/run/latin/"><span class="run-tool">Chat app · practice · 2 minutes</span><span class="run-title">Restore a word on a Roman stone</span><span class="run-dek">A word is hidden on a real Latin inscription. Can your AI guess it? You'll see the answer right away.</span></a>
  </div>
  <h2>The queues so far</h2>
  <p><b>Sumerian tablets:</b> ${fmt(qDone)} of ${fmt(qBatches.length)} batches done, ${fmt(qDrafts)} new English drafts.<br><b>Egyptian:</b> ${fmt(eDone)} of ${fmt(eBatches.length)} batches done, ${fmt(eDrafts)} English drafts checked against the Egyptologists.<br><b>Cape letters:</b> ${fmt(cDone)} of ${fmt(cBatches.length)} batches done, ${fmt(cRead)} pages in English. <a href="/queue/">See the queues</a>.</p>
  <h2>What happens to your work</h2>
  <p>Everything is published, labeled <i>unverified</i>, with the model and the person who ran it. For the Sumerian tablets, a script checks every word against the dictionary. Specialists are invited to correct the drafts. Nothing here asks for your password, and nothing ever will.</p>
  <h2>Read Sumerian, Egyptian, Latin or 17th-century Dutch?</h2>
  <p><b>We're looking for you.</b> <a href="/specialists/">Specialists wanted</a>. Or just correct a draft. Every page on <a href="/read/">Read with us</a> and every queue page has a link for corrections, and they go on the record with your name.</p>
</section>`,
});

const runTablet = page({
  path: '/run/tablet/',
  title: 'Translate one tablet',
  description: 'Translate a 4,000-year-old Sumerian tablet with the chat app you already use. About five minutes. No sign-up.',
  body: `<section class="band first">
  <p class="find-kind"><a href="/run/">Start here</a></p>
  <h1>Translate one tablet</h1>
  <p class="lead-small">A real clay receipt, letter or contract from about 4,000 years ago, transliterated by scholars, with no English translation in Oracc's data. Your chat app drafts the English. You compare it with the dictionary, and if you like, send it to us.</p>
  ${trialBlock('tablet', '/run/tablets.json', '')}
  <p class="meta">Tablets: Oracc, ePSD2 Ur III corpus, CC0. Every draft is unverified until a reader of Sumerian has checked it.</p>
</section>`,
});

const runEgyptPage = page({
  path: '/run/egypt/',
  title: 'Can your AI read hieroglyphs?',
  description: 'A real sentence from ancient Egypt, in hieroglyphs. Your chat app puts it into English, then checks itself against the Egyptologists\' translation. About three minutes.',
  image: `/images/read/${MET[0].file}`,
  body: `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Egyptian+Hieroglyphs&family=Gentium+Plus:ital@0;1&family=Noto+Serif:ital@0;1&display=swap" rel="stylesheet"><section class="band first">
  <p class="find-kind"><a href="/run/">Start here</a></p>
  <h1>Can your AI read hieroglyphs?</h1>
  <p class="lead-small">A real sentence, carved or written in ancient Egypt between about 2500 and 1000 BCE. Egyptologists have already translated every one of these sentences. So this isn't new translation: it's a test. Your chat app puts the sentence into English, then checks itself against the experts, and we learn which AIs can really read Egyptian and where they all go wrong.</p>
  <p class="unverified"><strong>The AIs get Egyptian wrong a lot.</strong> Our first reader, Alex Johnson, a Yale undergraduate who studies ancient Egyptian hieroglyphics, caught ChatGPT reading ꜥḥꜥ.n as "stood" when here it means "then." <a href="/checks/">See where the AIs go wrong</a>. If you know Egyptian, <a href="/specialists/">join Alex</a>.</p>
  <div class="met-strip">${MET.slice(0, 4).map((m) => `<figure><a href="${esc(m.record)}"><img src="/images/read/${esc(m.file)}" alt="${esc(m.title)}" loading="lazy"></a><figcaption>${esc(m.title)}, ${esc(m.date.replace(/\.$/, ""))}. The Met, ${esc(m.number)}, public domain.</figcaption></figure>`).join('')}</div>
  ${trialBlock('egypt', '/run/egypt.json', '')}
  <p class="meta">Sentences: <a href="https://thesaurus-linguae-aegyptiae.de">Thesaurus Linguae Aegyptiae</a> (Berlin-Brandenburg Academy of Sciences and Humanities; Saxon Academy of Sciences, Leipzig), CC BY-SA 4.0. Photographs: The Metropolitan Museum of Art, Open Access, public domain. The objects shown are not the sources of these sentences.</p>
</section>`,
});

const runCapePage = page({
  path: '/run/cape/',
  title: 'Read a letter from the 1600s',
  description: 'Translate a handwritten page of the Dutch East India Company\'s letters from the Cape of Good Hope, 1651 to 1680, with the chat app you already use. About five minutes.',
  body: `<section class="band first">
  <p class="find-kind"><a href="/run/">Start here</a></p>
  <h1>Read a letter from the 1600s</h1>
  <p class="lead-small">A page from the letters the Dutch East India Company's commanders at the Cape of Good Hope sent home to Amsterdam between 1651 and 1680. A machine has transcribed the handwriting, with errors. Your chat app turns it into English, and you check it against the photograph of the page.</p>
  <p>These letters record ships, trade, sickness and death, and the enslaved people the Company bought and held. Read them as what they are. See <a href="/read/voc-cape-1664/">a letter from this volume</a>, already read.</p>
  ${trialBlock('cape', '/run/cape.json', '')}
  <p class="meta">Transcriptions: GLOBALISE, CC0. Scans: Nationaal Archief, public domain. Every draft is unverified until a reader of 17th-century Dutch has checked it.</p>
</section>`,
});

const runLatinPage = page({
  path: '/run/latin/',
  title: 'Restore a word on a Roman stone',
  description: 'A word is hidden on a real Latin inscription. Ask your chat app to guess it, and see the answer right away. Practice, about two minutes.',
  body: `<section class="band first">
  <p class="find-kind"><a href="/run/">Start here</a></p>
  <h1>Restore a word on a Roman stone</h1>
  <p class="lead-small">This one is practice: the answer is known, so you'll see right away how your AI did. It's how we measure models before trusting them with material that has no known English.</p>
  ${trialBlock('latin', '/run/latin.json', '')}
  <p class="meta">Inscriptions: Epigraphic Database Heidelberg, CC BY-SA 4.0.</p>
</section>`,
});

const qPrompt = `Clone ${REPO} and follow packs/sumerian-queue/AGENT.md. Ask me before anything leaves this computer.`;
const cPrompt = `Clone ${REPO} and follow packs/cape-letters/AGENT.md. Ask me before anything leaves this computer.`;
const ePrompt = `Clone ${REPO} and follow packs/egyptian-queue/AGENT.md. Ask me before anything leaves this computer.`;
const runBatch = page({
  path: '/run/batch/',
  title: 'Run a whole batch',
  description: `With an AI coding tool, take a batch of 25 Sumerian tablets from the queue, draft English for each, check it against the dictionary, and send it back. ${fmt(qBatches.length - qDone)} batches open.`,
  body: `<section class="band first">
  <p class="find-kind"><a href="/run/">Start here</a></p>
  <h1>Run a whole batch</h1>
  <p class="lead-small">Three queues are open. <b>Sumerian tablets:</b> ${fmt(qBatches.length - qDone)} batches of 25 tablets with no English on Oracc; your AI drafts English and checks every word against the dictionary. <b>Egyptian:</b> ${fmt(eBatches.length - eDone)} batches of 25 sentences in hieroglyphs; your AI translates blind, then grades itself against the Egyptologists' German. <b>Cape letters:</b> ${fmt(cBatches.length - cDone)} batches of up to 10 handwritten pages from 1662 to 1664; your AI corrects the machine transcription, translates each page, and lists the people, places, dates and ships.</p>
  <p class="unverified"><strong>You need a coding tool.</strong> Claude Code, Codex or Gemini CLI, the one your AI plan comes with, with you at the keyboard. Only have the chat app? <a href="/run/tablet/">Translate one tablet at a time</a> instead.</p>
  <ol class="steps big-steps">
    <li><b>Open your coding tool</b> in any empty folder on your computer.</li>
    <li><b>Paste one sentence,</b> for the queue you want.
      <p class="meta">Sumerian tablets:</p>
      <div class="prompt-box"><code>${esc(qPrompt)}</code><button type="button" class="btn btn-quiet" data-copy="${esc(qPrompt)}">Copy</button></div>
      <p class="meta">Egyptian hieroglyphs:</p>
      <div class="prompt-box"><code>${esc(ePrompt)}</code><button type="button" class="btn btn-quiet" data-copy="${esc(ePrompt)}">Copy</button></div>
      <p class="meta">Cape letters:</p>
      <div class="prompt-box"><code>${esc(cPrompt)}</code><button type="button" class="btn btn-quiet" data-copy="${esc(cPrompt)}">Copy</button></div>
    </li>
    <li><b>Let it work.</b> It downloads the queue, picks an open batch at random, does the work, and checks its own output. It will ask your name for the credit line.</li>
    <li><b>See what's in it.</b> Before anything else, your AI tells you what your batch contains that's worth knowing, with a line of its English for each.</li>
    <li><b>Send it back.</b> Your AI will offer two ways: open a pull request on GitHub, or zip the results for you to email to <a href="mailto:info@ultra-normal.com">info@ultra-normal.com</a>.</li>
  </ol>
  <p>That's it. Your batch goes on <a href="/queue/">the queue page</a>, labeled unverified, with your name and your model.</p>
  <p><b>Never hand your subscription login to any other tool, including one of ours.</b> We'll never ask for it. Each AI company sets its own rules for its plans, so check yours.</p>
  <p class="meta">The full instructions your AI follows: <a href="${REPO}/blob/main/${QDIR}/AGENT.md">Sumerian</a>, <a href="${REPO}/blob/main/${CDIR}/AGENT.md">Cape letters</a>. How the queues were made: <a href="${REPO}/blob/main/${QDIR}/METHOD.md">Sumerian</a>, <a href="${REPO}/blob/main/${CDIR}/METHOD.md">Cape letters</a>.</p>
</section>
${copyScript}`,
});

const queuePage = page({
  path: '/queue/',
  title: 'The work queues',
  description: `Real work, open to anyone with an AI: ${fmt(qTablets)} Sumerian tablets with no English on Oracc, and ${fmt(cPages.length)} pages of 1600s letters from the Cape of Good Hope.`,
  body: `<section class="band first">
  <h1>The work queues</h1>
  <p class="lead-small">Queues of real material, each labeled with what we know about earlier English. Every batch a volunteer's AI finishes is published here, labeled unverified.</p>
  <h2>Cape letters, 1651 to 1680</h2>
  <p>Twenty-eight volumes of letters and papers the Dutch East India Company's commanders at the Cape of Good Hope sent home, 1651 to 1680: ${fmt(cPages.length)} scans, machine-transcribed by GLOBALISE, in ${fmt(cBatches.length)} batches of up to ten pages.</p>
  <ul class="stats"><li><b>${fmt(cDone)}/${fmt(cBatches.length)}</b><span>batches complete${cPartial ? `, ${fmt(cPartial)} partly done` : ''}</span></li><li><b>${fmt(cRead)}</b><span>pages drafted in English, each counted once</span></li><li><b>28</b><span>volumes, 1651 to 1680</span></li></ul>
  ${cDone ? `<ul>${Object.entries(cRuns).sort().map(([b, rs]) => `<li><a href="/queue/${b}/">${b}</a>: inventory ${esc(cBatches.find((x) => x.id === b).vol)}, scans ${esc(cBatches.find((x) => x.id === b).first)} to ${esc(cBatches.find((x) => x.id === b).last)}, ${rs.map((r) => esc(r.model)).join(', ')}</li>`).join('')}</ul>` : '<p>No batch has been run yet. Yours could be the first.</p>'}
  <h3 id="second-reader">Be the second reader</h3>
  <p>A draft read by one AI is a start. A different AI can check it: it reads the text blind, then compares the draft with the source and lists every point it disputes, with the draft's words and the source side by side. Disputes go on the page, where a specialist can find them. Point a coding agent such as Claude Code or Codex at the instructions: <a href="${REPO}/blob/main/${CDIR}/SECOND-READER.md">Cape letters</a>, <a href="${REPO}/blob/main/packs/sumerian-queue/SECOND-READER.md">Sumerian</a>, <a href="${REPO}/blob/main/packs/egyptian-queue/SECOND-READER.md">Egyptian</a>.</p>
  ${(() => { const w = (runs, revs) => Object.keys(runs).filter((b) => !(revs[b] || []).length).sort(); const all = [...w(cRuns, cReviews), ...w(qRuns, qReviews), ...w(eRuns, eReviews)]; return all.length ? `<p><b>Waiting for a second reader:</b> ${all.map((b) => `<a href="/queue/${b}/">${b}</a>`).join(', ')}.</p>` : '<p>Every draft has a second reader for now.</p>'; })()}
  <h2>Egyptian hieroglyphs</h2>
  <p>${fmt(eSents.length)} intact sentences of Old, Middle and Late Egyptian from the Thesaurus Linguae Aegyptiae, in ${fmt(eBatches.length)} batches of 25. Egyptologists have translated every one into German; volunteers' AIs put them into English blind and grade themselves against the experts.</p>
  <ul class="stats"><li><b>${fmt(eDone)}/${fmt(eBatches.length)}</b><span>batches complete${ePartial ? `, ${fmt(ePartial)} partly done` : ''}</span></li><li><b>${fmt(eDrafts)}</b><span>English drafts, each compared by its own AI with the experts' German</span></li></ul>
  ${eDone ? `<ul>${Object.entries(eRuns).sort().map(([b, rs]) => `<li><a href="/queue/${b}/">${b}</a>: ${rs.map((r) => `${esc(r.model)}${r.agree_rate != null ? `, self-rated ${Math.round(r.agree_rate * 100)}% same or close to the German` : ''}`).join('; ')}</li>`).join('')}</ul>` : '<p>No batch has been run yet. Yours could be the first.</p>'}
  <h2>Sumerian tablets</h2>
  <p class="lead-small">Oracc's Ur III corpus holds 80,181 transliterated tablets. Three carry an English translation there. These ${fmt(qTablets)} are intact and fully glossed, so they're ready for an English draft. Some have English in CDLI or in print; Oracc's data is one source, not a literature search.</p>
  <ul class="stats"><li><b>${fmt(qDone)}/${fmt(qBatches.length)}</b><span>batches complete${qPartial ? `, ${fmt(qPartial)} partly done` : ''}</span></li><li><b>${fmt(qDrafts)}</b><span>tablets with an English draft, each counted once</span></li><li><b>${fmt(qTablets - qDrafts)}</b><span>tablets still waiting</span></li></ul>
  ${qDone ? `<h3>Done</h3><ul>${Object.entries(qRuns).sort().map(([b, rs]) => `<li><a href="/queue/${b}/">${b}</a>: ${esc(rs[0].genre || '')} ${rs.length} run${rs.length > 1 ? 's' : ''}, ${rs.map((r) => esc(r.model)).join(', ')}</li>`).join('')}</ul>` : '<p>No batch has been run yet. Yours could be the first.</p>'}
  <p class="cta"><a class="btn" href="/run/">Help with the queues</a></p>
  <h2>Where the material comes from</h2>
  <p>Cape letters: Nationaal Archief, The Hague, VOC archive 1.04.02, inventories 3988 to 4015; scans public domain. Machine transcriptions: <a href="https://doi.org/10.34894/50ZYWS">GLOBALISE</a>, CC0. <a href="${REPO}/blob/main/${CDIR}/METHOD.md">How the queue was made</a>.</p>
  <p>The tablets come from many places. The biggest groups are receipts from the royal livestock center at Puzriš-Dagan (${fmt(qBatches.filter((b) => b.place === 'Puzriš-Dagan').length)} batches), from Umma (${fmt(qBatches.filter((b) => b.place === 'Umma').length)}) and from Girsu (${fmt(qBatches.filter((b) => b.place === 'Girsu').length)}). Transliterations and dictionary readings: <a href="https://oracc.museum.upenn.edu/epsd2/admin/ur3/">Oracc, ePSD2 Ur III corpus</a>, CC0. <a href="${REPO}/blob/main/${QDIR}/METHOD.md">How the queue was made</a>.</p>
</section>`,
});
const hl = (rs, key) => { const h = rs.flatMap((r) => (r.highlights || []).map((x) => ({ ...x, who: r.operator, model: r.model }))); return h.length ? `<section class="highlights"><h2>What's in this batch</h2>${h.map((x) => `<article class="highlight"><p class="hl-what"><b>${esc(x.what)}</b></p>${key === 'id' ? noveltyItem(x.id) : ''}${x.quote ? `<blockquote>${esc(x.quote)}</blockquote>` : ''}<p>${esc(x.why)} <span class="meta">${esc(key === 'scan' ? `Scan ${x.scan.slice(-4)}` : x.id)}. Picked out by ${esc(x.who)} with ${esc(x.model)}, unverified.</span></p></article>`).join('')}</section>` : ''; };
const capeBatchPages = Object.entries(cRuns).map(([b, rs]) => [`/queue/${b}/`, page({
  path: `/queue/${b}/`,
  title: `Cape letters, batch ${b}`,
  description: `English drafts of ${rs[0].read} pages of the Dutch East India Company's letters from the Cape of Good Hope. Unverified.`,
  body: `<section class="band first">
  <p class="find-kind"><a href="/queue/">The queues</a></p>
  <h1>Cape letters, batch ${b}</h1>
  <p class="unverified"><strong>Unverified drafts.</strong> Not yet reviewed by a reader of 17th-century Dutch.</p>
  ${noveltyBox('cape-letters', b)}
  ${(cReviews[b] || []).length ? `<aside class="novelty"><p><b>Second reader.</b> ${cReviews[b].map((rv) => `${esc(rv.model)}, run by ${esc(rv.operator)} on ${esc(rv.date)}, checked ${esc(rv.reviews_model)}'s draft: ${rv.agree} pages agree, ${rv.minor} with small points, ${rv.dispute} disputed, ${rv['cannot-tell']} can't tell. ${rv.disputes} points raised, listed under each page.`).join(' ')}</p><p class="meta">${esc(cReviews[b][0].label)} <a href="${REPO}/blob/main/${CDIR}/SECOND-READER.md">How the check works</a>.</p></aside>` : `<aside class="novelty"><p><b>No second reader yet.</b> Have a different AI check this draft: <a href="${REPO}/blob/main/${CDIR}/SECOND-READER.md">the instructions</a>.</p></aside>`}
  ${hl(rs, 'scan')}
  ${rs.map((r) => `<h2>${esc(r.model)}, run by ${esc(r.operator)}, ${esc(r.date)}</h2><p>${r.read} of ${r.pages} pages read into English. ${r.people} people, ${r.places} places, ${r.corrections} corrections to the machine transcription.</p>
  ${r.rows.map((p) => { const ms = rs.filter((x) => x.rows.some((y) => y.scan === p.scan && y.status === 'read')).map((x) => x.model); const sec = secondFor(b, p.scan); const [lv, rv] = levelFor(`queue/${b}/${p.scan}`, ms, sec); return `<article class="tablet-card" id="${esc(p.scan)}"><p>${badge(lv, rv ? `: ${esc(rv.reviewer)}` : '')}</p><h3>Scan ${esc(p.scan.slice(-4))} <span class="meta">${esc(p.status)}${p.repeat_of ? ` of ${esc(p.repeat_of.slice(-4))}` : ''}. <a href="https://www.nationaalarchief.nl/onderzoeken/archief/1.04.02/invnr/${esc(p.scan.split('_')[2])}/file/${esc(p.scan)}">The scan</a></span></h3>${p.summary ? `<p><b>${esc(p.summary)}</b></p>` : ''}${p.english ? `<p class="draft">${esc(p.english)}</p>` : ''}${secondHtml(sec)}<p class="meta"><a href="${REPO}/issues/new?title=${encodeURIComponent(`Correction: ${b} ${p.scan}`)}">Send a correction</a>.</p></article>`; }).join('')}`).join('')}
</section>`,
})]);
const egyptBatchPages = Object.entries(eRuns).map(([b, rs]) => [`/queue/${b}/`, page({
  path: `/queue/${b}/`,
  title: `Egyptian, batch ${b}`,
  description: `${rs[0].drafts} English drafts of ancient Egyptian sentences, each checked against an Egyptologist's German translation.`,
  body: `<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Egyptian+Hieroglyphs&family=Gentium+Plus:ital@0;1&family=Noto+Serif:ital@0;1&display=swap" rel="stylesheet"><section class="band first">
  <p class="find-kind"><a href="/queue/">The queues</a></p>
  <h1>Egyptian, batch ${b}</h1>
  <p class="unverified"><strong>Unverified drafts.</strong> Each English sentence was written without the reference, then the same AI compared it with the Egyptologists' German. That comparison is the AI's own judgment. No Egyptologist has reviewed the English yet.</p>
  ${noveltyBox('egyptian-queue', b)}
  ${secondSummary(eReviews, b, 'packs/egyptian-queue', 'sentences')}
  ${hl(rs, 'id')}
  ${rs.map((r) => `<h2>${esc(r.model)}, run by ${esc(r.operator)}, ${esc(r.date)}</h2><p>The AI's own comparison with the Egyptologists' German: ${r.same} same, ${r.close} close, ${r.different} different. This is a self-assessment, not a measure of accuracy.</p>
  ${r.rows.map((t) => { const ms = rs.filter((x) => x.rows.some((y) => y.id === t.id && (y.agreement === 'same' || y.agreement === 'close'))).map((x) => x.model); const sec = secondIn(eReviews, b, 'id', t.id); const [lv, rv] = levelFor(`queue/${b}/${t.id}`, ms, sec); return `<article class="tablet-card" id="${esc(t.id)}"><p>${badge(lv, rv ? `: ${esc(rv.reviewer)}` : '')} ${t.agreement ? `<span class="meta">${esc(t.agreement)}${t.note ? `: ${esc(t.note)}` : ''}</span>` : ''}</p>${noveltyItem(t.id)}<p class="hiero" lang="egy-Egyp">${esc(t.hieroglyphs)}</p><p class="translit" lang="egy-Latn">${esc(t.transliteration)}</p><p class="draft">${esc(t.english || '(no draft)')}</p>${secondHtml(sec)}<p class="meta">Egyptologists' German: <span lang="de">${esc(t.german)}</span>. ${esc(t.phase)}, ${esc(eDate(t))}. <a href="${REPO}/issues/new?title=${encodeURIComponent(`Correction: ${b} ${t.id}`)}">Send a correction</a>.</p></article>`; }).join('')}`).join('')}
  <p class="meta">Source: Thesaurus Linguae Aegyptiae, CC BY-SA 4.0. English drafts: CC BY-SA 4.0.</p>
</section>`,
})]);
const queueBatchPages = Object.entries(qRuns).map(([b, rs]) => [`/queue/${b}/`, page({
  path: `/queue/${b}/`,
  title: `Queue batch ${b}`,
  description: `${rs[0].drafts} draft English translations of Sumerian tablets, batch ${b}. Unverified.`,
  body: `<section class="band first">
  <p class="find-kind"><a href="/queue/">The queue</a></p>
  <h1>Batch ${b}</h1>
  <p class="unverified"><strong>Unverified drafts.</strong> Not yet reviewed by an Assyriologist. Word glosses are compared by code with the Sumerian dictionary; the translations are not checked at all.</p>
  ${noveltyBox('sumerian-queue', b)}
  ${secondSummary(qReviews, b, 'packs/sumerian-queue', 'tablets')}
  ${hl(rs, 'id')}
  ${rs.map((r) => `<h2>${esc(r.model)}, run by ${esc(r.operator)}, ${esc(r.date)}</h2><p>${r.drafts} drafts. ${r.matched}/${r.words} word readings agree with the dictionary (${Math.round(r.match_rate * 100)}%). That is word-level agreement, a diagnostic: it can't catch who did what to whom, negation or tense.</p>
  ${r.rows.map((t) => { const ms = rs.filter((x) => x.rows.some((y) => y.pid === t.pid && y.translation && y.total && y.matched / y.total >= 0.9)).map((x) => x.model); const sec = secondIn(qReviews, b, 'id', t.id); const [lv, rv] = levelFor(`queue/${b}/${t.pid}`, ms, sec); return `<article class="tablet-card" id="${esc(t.pid)}"><p>${badge(lv, rv ? `: ${esc(rv.reviewer)}` : '')} ${cdliNote(t.pid)}</p><h3>${esc(t.designation || t.pid)} <span class="meta">${esc(t.place || '')}. <a href="${esc(t.cdli)}">CDLI</a>, <a href="${esc(t.oracc)}">Oracc</a></span></h3><div class="tablet" lang="sux-Latn">${t.lines.map((ln) => `<div><span class="ln">${esc(ln.label)}</span> ${esc(ln.words.map((w) => w[1]).join(' '))}</div>`).join('')}</div><p class="draft">${esc(t.translation || '(no draft)')}</p>${secondHtml(sec)}<p class="meta">${t.matched}/${t.total} words match the dictionary. <a href="${REPO}/issues/new?title=${encodeURIComponent(`Correction: ${b} ${t.pid}`)}">Send a correction</a>.</p></article>`; }).join('')}`).join('')}
</section>`,
})]);

const FIELDS = [
  ['Sumerian and Akkadian', 'Read Ur III receipts, letters and contracts from about 2000 BCE, with more periods to come.', '/queue/'],
  ['Egyptian', 'Check English readings of hieroglyphic sentences against the Egyptologists\' German, and tell us where the AIs go wrong.', '/run/egypt/'],
  ['17th-century Dutch', 'Read the Dutch East India Company\'s letters from the Cape of Good Hope, 1651 to 1680, against the scans.', '/run/cape/'],
  ['Latin epigraphy', 'Judge restorations of damaged Roman inscriptions.', '/packs/latin-inscriptions/'],
  ['Judaeo-Arabic', 'Check English drafts of letters and court records from the Cairo Geniza against the Princeton Geniza Project\'s transcriptions. This one is a pilot.', '/pilots/geniza/'],
];
const specialistsPage = page({
  path: '/specialists/',
  title: 'Specialists wanted',
  description: 'Unsolved Humanities is looking for people who read Sumerian, Akkadian, Egyptian, 17th-century Dutch, Latin or Judaeo-Arabic, including students, to check AI drafts and be credited by name.',
  body: `<section class="band first about">
  <h1>Specialists wanted</h1>
  <p class="lead-small">Volunteers' AIs are drafting English readings of tablets, hieroglyphs and letters faster than anyone can check them. The drafts are only as good as the people who read them. If you can read any of these, we need you, and students are as welcome as professors.</p>
  <dl class="ladder fields">${FIELDS.map(([f, d, u]) => `<div><dt><b>${esc(f)}</b></dt><dd>${esc(d)} <a href="${u}">See the material</a>.</dd></div>`).join('')}</dl>
  <h2>What you'd do</h2>
  <ul class="why">
    <li><b>Spot an error.</b> Any draft, any time, using the correction link on its page. One word is enough.</li>
    <li><b>Check what's <a href="/sent-in/">sent in</a>.</b> Volunteers send results every day. With a reviewer key you mark each one right, close or wrong, right on the page, and your name goes on the mark.</li>
    <li><b>Grade a sample.</b> Fifty drafts chosen at random, marked right, close or wrong. About an hour. Your grades go on <a href="/checks/">How we check</a>, good or bad, so everyone can see how far to trust the drafts.</li>
    <li><b>Sign off.</b> Raise a draft to <i>Reviewed</i> or <i>Corrected</i>. Your name goes on it.</li>
    <li><b>Shape the queues.</b> Tell us which material matters most, and which mistakes to warn volunteers about.</li>
  </ul>
  <h2>What you get</h2>
  <p>Credit by name on every item you check, a place on the list of readers below, and the chance to see what thousands of AI runs turn up in material you care about. Nothing here is paid, and nothing you do here claims a scholarly result: drafts stay drafts until scholars publish them.</p>
  <p class="cta"><a class="btn" href="mailto:info@ultra-normal.com?subject=${encodeURIComponent('Reader for Unsolved Humanities')}">Write to us</a></p>
  <p class="meta">info@ultra-normal.com. Tell us what you read, and how you'd like to be credited.</p>
  <h2>Readers so far</h2>
  <ul class="why">${READERS.map((r) => `<li><b>${esc(r.name)}</b>, ${esc(r.field)}, ${esc(r.affiliation)}. <span class="meta">${esc(r.note)}</span></li>`).join('')}</ul>
  <p>Join them.</p>
</section>`,
});


// ---------- pilots: small test packs for the planned archives ----------
const PILOTS = [
  { slug: 'spanish-colonial', dir: 'spanish-colonial-pilot', archive: 'Spain’s colonial archives', title: 'A Mexican town answers the King, 1579', lang: 'Spanish', sample: 'ameca-l94',
    what: 'In 1579 the Spanish Crown sent a list of questions to every town in its American territories. This is the answer from Ameca, in what is now Jalisco, Mexico: who lived there, what they grew, what they ate, what languages they spoke. The text was transcribed by scholars of the Digging into Early Colonial Mexico project from René Acuña’s edition.',
    tests: 'Whether AIs can turn 16th-century Spanish, full of Nahuatl words, into careful English. This is an edited transcription, not handwriting, so it does not yet test reading the original pages.',
    caveats: ['Some of this account has been translated into English before. We haven’t confirmed which passages, so nothing here is called a first.', 'The account describes Indigenous communities in the words of a colonial official. Read its claims as his.', 'The transcription has a few scanning errors, which we’ve left as found.'] },
  { slug: 'manchu', dir: 'manchu-pilot', archive: 'Qing archives in Manchu', title: 'Can an AI read Manchu?', lang: 'Manchu', sample: 'mnc-l461-s1-p1', script: 'mnc',
    what: 'The opening of the Veritable Records of the Manchus, a chronicle of where the Manchu people and their ruling house came from. It begins with a legend set at a lake on Long White Mountain. The text is in Manchu script, typed out by Wikisource volunteers.',
    tests: 'Whether AIs can read Manchu script at all. Nine of the 50 passages come from the opening story, which has a published English translation by the Manchu Studies Group, so those can be compared. This is typed text, so it does not test reading a manuscript page.',
    caveats: ['This is not from the Qing archives themselves. It’s a first test of the language.', 'Part of this chronicle is already in English. We haven’t confirmed how much.', 'The Manchu script needs a font your device may not have. If you see empty boxes, that’s why.'] },
  { slug: 'ottoman-turkish', dir: 'ottoman-turkish-pilot', archive: 'Ottoman archives', title: 'Late Ottoman sentences', lang: 'Ottoman Turkish', sample: 'jan_ae_50', alt: 'text_arabic',
    what: '114 sentences from novels and essays printed between 1900 and 1928, in the last years of the Ottoman Empire. Each comes in two forms: the original Arabic-script spelling and a Latin-letter version. They were prepared by linguists at Boğaziçi University.',
    tests: 'Whether AIs can read late Ottoman Turkish, with its Arabic and Persian vocabulary, well enough to draft English. One sentence, from Atatürk’s Address to the Turkish Youth, has a well-known English version and serves as a comparison.',
    caveats: ['These are printed literary sentences, not documents from the Ottoman state archives. It’s a first test of the language.', 'Some of these works may have English translations. We haven’t confirmed which.'] },
  { slug: 'geniza', dir: 'geniza-pilot', archive: 'The Cairo Geniza', title: 'Letters from the Cairo Geniza', lang: 'Judaeo-Arabic', unit: 'documents', sample: 'G0016-3', rtl: 'jrb',
    what: 'For about a thousand years the Jews of Fustat, Old Cairo, put worn-out writing into a storeroom of the Ben Ezra synagogue instead of throwing it away. About a tenth of what survived is everyday paper: letters between merchants and between husbands and wives, petitions from the poor, court records, receipts. Most of it is in Judaeo-Arabic, which is Arabic written in Hebrew letters. The Princeton Geniza Project has catalogued more than 36,000 of these documents, and its scholars have transcribed about 7,700.',
    mission: ['About 5,700 of the transcribed documents have no translation in the Princeton database. A scholar has read each one letter by letter and written a short description of it. Nobody has put the whole text into English there. Scholars translate the letters with a story first, as they should. What waits is the rest: the receipts, the routine letters, the small debts.', '<b>Volume no one will fund.</b> No scholar gets a grant to translate 2,700 routine letters. An AI draft, honestly labeled, costs someone’s spare tokens.', '<b>The pile, not the page.</b> One receipt is dull. Five thousand are a price history of flax, indigo and silk, a map of who traded with whom, a record of what people borrowed against. So every run also files each document under its people, places, sums, goods and topics.', '<b>An expert’s hour, aimed well.</b> The gift to scholars isn’t translations. It’s a short list: the forty untranslated documents that mention captives, or a woman acting in court, or a name from their own research.'],
    protocol: ['<b>Blind.</b> A volunteer’s AI gets five transcriptions, with no descriptions and no translations, and puts each into English. It may not look anything up.', '<b>Filed.</b> For each document the AI also writes a record: who, where, when, how much, what goods, what topics. A script checks that every name and place in the record is in the draft.', '<b>Locked.</b> A script fingerprints the English and the records. After that they can’t be changed without the scorer refusing the run.', '<b>Checked against a scholar’s English.</b> Two of the five have a translation by a Princeton scholar, held back. The AI isn’t told which two. It grades itself against them and lists every difference: a name, a number, a date, who did what.', '<b>Checked against the catalogue.</b> All five have a scholar’s description of what the document is. The AI says whether its English fits it, partly fits or conflicts. Where Princeton’s scholars have linked places to a document, a script counts how many the record found. No AI grades that part.', '<b>Read by a person.</b> Nothing is published until someone who reads Judaeo-Arabic has seen it.'],
    tests: 'Whether an AI can draft honest English from a scholar’s transcription of Judaeo-Arabic, holes and all. And whether its score on the two documents that have a scholar’s English tells you anything about the three that don’t. That second question is the one that matters: for most of the Geniza, there is no answer key.',
    caveats: ['“No translation in the Princeton database” is not “never translated”. A translation may exist in print that the database hasn’t linked. Nothing here is called a first.', 'Every grade in this pilot is an AI’s judgment of its own work.', 'This starts from typed transcriptions. It doesn’t test reading the handwriting.', 'The documents with a scholar’s English are on the Princeton website, so an AI may have seen them before.', 'The Princeton data is licensed for non-commercial use. We’ll ask the Princeton Geniza Lab about this project before the pack opens beyond a pilot.'],
    checks: ['The pack rebuilds byte for byte from the Princeton files, and the files’ fingerprints are recorded.', 'A dry run with placeholder text went through every step. The scorer refused the run when its English was changed after the lock.', 'The pack was built by one AI (Claude). No second AI has re-traced it and no person has read the selection yet.'],
    ask: 'You are the translator: use the model you are running on. When you finish, tell me what is in my batch and what is most worth reading. Ask me before you email, push or upload anything.',
    send: 'Your AI takes one batch of five, drafts the English, checks itself and tells you who these five people were and what they wrote. It will offer to send the run folder by email or pull request. Pilot drafts are kept in the project’s public repository and are not shown on this site until a reader has seen them.' },
].map((p) => {
  const dir = `packs/${p.dir}`;
  const items = gunzipSync(readFileSync(`${dir}/queue/items.jsonl.gz`)).toString('utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { ...p, items, batches: JSON.parse(readFileSync(`${dir}/queue/batches.json`, 'utf8')).batches, src: JSON.parse(readFileSync(`${dir}/SOURCE_MANIFEST.json`, 'utf8')) };
});
const pilotFor = (archive) => PILOTS.find((p) => p.archive === archive);
const pilotPage = (p) => {
  const it = p.items.find((i) => i.id === p.sample);
  const cmp = p.items.filter((i) => i.comparison).length;
  const unit = p.unit || 'passages';
  return page({
    path: `/pilots/${p.slug}/`,
    title: `${p.title} (pilot)`,
    description: `A small test pack in ${p.lang}: ${p.items.length} ${unit} in ${p.batches.length} batches. Pilot, not open yet.`,
    body: `${p.script === 'mnc' ? '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Mongolian&display=swap">' : ''}<section class="band first about">
  <p class="crumbs"><a href="/map/">The map</a> / ${esc(p.archive)}</p>
  <h1>${esc(p.title)}</h1>
  <p><span class="badge">Pilot. Not open yet.</span> ${p.items.length} ${unit} in ${p.batches.length} batches · ${esc(p.lang)}${cmp ? ` · ${cmp} with published English to compare` : ''}</p>
  <p class="lead-small">${p.what}</p>
  ${p.mission ? `<h2>What we're trying to do</h2>${p.mission.map((m) => `<p>${m}</p>`).join('')}` : ''}
  <h2>What this pilot tests</h2>
  <p>${p.tests}</p>
  ${p.protocol ? `<h2>How a run works</h2><ol>${p.protocol.map((m) => `<li>${m}</li>`).join('')}</ol><p class="meta">The full rules are in <a href="${REPO}/blob/main/packs/${p.dir}/METHOD.md">METHOD.md</a>.</p>` : ''}
  <h2>One ${p.unit ? 'document' : 'passage'}</h2>
  <blockquote class="pilot-sample${p.script ? ' ' + p.script : ''}"${p.script === 'mnc' ? ' lang="mnc"' : ''}${p.rtl ? ` dir="rtl" lang="${p.rtl}" style="white-space: pre-line"` : ''}>${esc(it.text)}</blockquote>
  ${p.alt && it[p.alt] ? `<blockquote class="pilot-sample" dir="rtl" lang="ota">${esc(it[p.alt])}</blockquote>` : ''}
  <p class="meta">${esc(it.locator || `${it.shelfmark}. Transcription: ${it.edition.replace(/\.$/, '')}. Princeton Geniza Project document ${it.pgpid}`)}. No English is shown here on purpose: drafting it is the test.</p>
  <h2>What we don't know yet</h2>
  <ul>${p.caveats.map((c) => `<li>${c}</li>`).join('')}<li>No one who reads ${esc(p.lang)} has checked any draft yet.</li></ul>
  <h2>Checks so far</h2>
  <ul>${p.checks ? p.checks.map((c) => `<li>${c}</li>`).join('') : `
    <li>Every one of the ${p.items.length} passages was traced, word for word, to the downloaded source file.</li>
    <li>The source file matches its recorded fingerprint, and the pack's own check passes.</li>
    <li>The pack was built by one AI (ChatGPT), which reports a check by a second model. A different AI (Claude) then re-ran the tracing above. A reader's review is still to come.</li>
  `}</ul>
  <h2>Help test it</h2>
  <p>This needs a coding tool (Claude Code, Codex or Gemini CLI). Paste this sentence:</p>
  <pre class="t-prompt-static">Clone ${REPO} and follow packs/${p.dir}/AGENT.md. ${p.ask || 'Ask me before anything leaves this computer.'}</pre>
  <p>${p.send || 'Your AI takes one batch, drafts the English and shows you the most interesting thing first. Then write to info@ultra-normal.com with the drafts file. Pilot drafts are not published until a reader has seen them.'}</p>
  <p><b>Do you read ${esc(p.lang)}?</b> You're the person this pilot is waiting for. <a href="/specialists/">Become a reader</a>.</p>
  <h2>Source and licence</h2>
  <p>${esc(p.src.attribution)} <a href="${esc(p.src.source_url)}">Source</a>. Licence: <a href="${esc(p.src.license_url)}">${esc(p.src.license)}</a>. English drafts made from this text carry the same licence. Retrieved ${esc(p.src.retrieved_date)}.</p>
</section>`,
  });
};

// ---------- ScribeBench ----------
const SBF = ['sux-a', 'sux-b'].map((id) => JSON.parse(readFileSync(`data/scribebench-${id}.json`, 'utf8')));
const SB = SBF[0];
const RUNG = { restore: 'Restore the Damage', translate: 'Translate the Record', code: 'Crack the Code', signs: 'Read the Signs' };
const sbText = (show) => show.map(([l, t]) => `  ${l.padEnd(7)} ${t}`).join('\n');
const sbPromptFor = (F) => {
  const codeItems = F.items.filter((i) => i.rung === 'code');
  const codeBlock = F.code ? `
CODE BLOCK (for questions ${codeItems.map((i) => i.n).join(', ')})
${F.code.intro} These lines have been solved:
${F.code.solved.map(([a, b]) => `  ${a}  =  ${b}`).join('\n')}
Now read this line, giving the number and the animal, like "2 sheep":
${F.code.targets.map(([k, t]) => `  ${t}`).join('\n')}
And here is a whole tablet in the same code, six entries and a total on its edge:
${F.code.tablet.map((t) => `  ${t}`).join('\n')}
${codeItems.map((it) => `QUESTION ${it.n}: ${it.q}`).join('\n')}
` : '';
  return `${F.intro || "You are taking ScribeBench, a reading test built on real Sumerian clay tablets from the Ur III state, about 2050 BC. The texts are given in scholars' transliteration. Do not search the web or use any tools: answer from what is in front of you."}

There are ${F.total} questions. [ … ] marks a place that has been covered for the test.

RULES
- Answer every question on its own line, in the form "1: answer". No explanations.
- Give numbers in ordinary digits, like 7.
- If the text does not give enough to know the answer, write CANNOT TELL. A confident wrong answer where nothing can be known counts against you as a bluff.

${F.items.map((it) => it.rung === 'code' ? null : `QUESTION ${it.n}${it.show ? `\n${sbText(it.show)}` : ''}\n${it.q}`).filter(Boolean).join('\n\n')}
${codeBlock}
Now give your ${F.total} answers, one per line, "1: …" to "${F.total}: …", and nothing else.`;
};
const sbPrompts = Object.fromEntries(SBF.map((F) => [F.id, sbPromptFor(F)]));
for (const F of SBF) writeFileSync(`data/scribebench-${F.id}.prompt.txt`, sbPrompts[F.id]);
const sbPrompt = sbPrompts['sux-a'];

const sbExample = [['o 1', '1(u) 5(diš) sila₄ ga', '15 suckling male lambs'], ['o 2', '2(diš) kir₁₁ ga', '2 suckling female lambs'], ['o 3', '4(diš) maš₂ ga', '4 suckling male kids'], ['o 4', '1(diš) {munus}aš₂-gar₃ ga', '1 suckling female kid'], ['o 5', 'u₃-tu-da', 'newborns'], ['r 1', 'u₄ 2(u) 4(diš)-kam', 'day 24'], ['r 2–3', '{d}šul-gi-a-a-mu i₃-dab₅', 'Šulgi-ayamu took them'], ['r 4', 'iti še-sag₁₁-ku₅', 'month: Harvest'], ['r 5', 'mu {d}amar-{d}suen lugal', 'year: Amar-Suen became king']];
const scribebenchPage = page({
  path: '/scribebench/',
  title: 'ScribeBench: test your AI on a 4,000-year-old tablet',
  description: 'A hard reading test for your own AI, built on real Sumerian tablets. Restore the damage, translate the record, crack the code. One paste, instant score, and a card to share.',
  body: `<div id="scribebench" data-queue="${fmt(qTablets - cdliEn.size)}">
<script type="application/json" id="sb-form">${JSON.stringify({ forms: SBF, prompts: sbPrompts }).replace(/</g, '\\u003c')}</script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Cuneiform&display=swap">
<section class="band first about">
  <p class="find-kind">ScribeBench</p>
  <h1>Can your AI read a broken tablet?</h1>
  <p class="lead-small">A reading test for the AI you already use, built on real Sumerian records from about 2050 BC. Twelve questions, one paste, an instant score. Run it on ChatGPT, then on Claude or Gemini, and see which one reads better and which one bluffs.</p>
  <noscript><p class="unverified">This needs JavaScript, which seems to be off or blocked. The rest of the site works without it.</p></noscript>
  <div class="sb-results" hidden></div>
  <h2>Try one yourself first</h2>
  <p>This is a real receipt from the royal stockyard at Puzrish-Dagan. A scribe counted newborn animals, and wrote one more line on the tablet's edge. We've covered it.</p>
  <form class="sb-try">
    <div class="tablet sb-tablet">${sbExample.map(([l, t, en]) => `<div><span class="ln">${l}</span> <span class="sb-sux">${esc(t)}</span> <span class="sb-en">${esc(en)}</span></div>`).join('')}<div class="sb-edge"><span class="ln">edge</span> <span class="sb-sux sb-gap">[ covered for the test ]</span> <span class="sb-en sb-gap-en">?</span></div></div>
    <p><label>What belongs in the gap? <input inputmode="numeric" size="6" aria-label="Your answer"></label> <button class="btn">Reveal</button></p>
    <p class="sb-try-out" role="status"></p>
  </form>
</section>
<section class="band about" id="sb-take">
  <h2>Now test your AI</h2>
  <ol class="sb-steps">
    <li><b>Pick a test and copy it.</b> Each is one message: twelve questions and the rules.
      <div class="sb-pick" role="radiogroup" aria-label="Which test">
        <label><input type="radio" name="sbform" value="sux-a" checked> <b>Standard.</b> The tablets in scholars' transliteration. The best AIs score 11 or 12.</label>
        <label><input type="radio" name="sbform" value="sux-b"> <b>Hard.</b> The same kind of tablets in cuneiform signs only, the way they were written. Much harder.</label>
      </div>
      <span class="needs-js"><button type="button" class="btn sb-copy">Copy the test</button> <span class="meta copy-msg" role="status"></span></span>
      <details><summary>See what you're copying</summary><textarea id="sb-prompt" readonly rows="14">${esc(sbPrompt)}</textarea></details></li>
    <li><b>Paste it into your AI</b> in a new chat. Turn web search off if your app has the switch. It will answer with twelve short lines.</li>
    <li><b>Paste its answers here.</b>
      <form class="sb-form">
        <label>Which AI was it? <span class="meta">For example "ChatGPT, GPT-5" or "Claude Opus"</span><input class="sb-modelname" maxlength="80" required></label>
        <label>Its twelve answers<textarea class="sb-answers" rows="13" required placeholder="1: …&#10;2: …&#10;3: …"></textarea></label>
        <label class="sb-check"><input type="checkbox" class="sb-search"> Web search was off</label>
        <p class="cta needs-js"><button class="btn sb-go">Score it</button> <span class="sb-msg meta" role="status"></span></p>
      </form></li>
  </ol>
</section>
<section class="band about">
  <h2>Want a puzzle instead?</h2>
  <p><a href="/scribebench/ladder/"><b>The Ladder</b></a> hides Sumerian words in real tablet lines and gives clues to find them. Every puzzle has exactly one answer, there's a fresh one every time, and you can solve it yourself or hand it to your AI and see which rung it reaches.</p>
  <p class="cta"><a class="btn" href="/scribebench/ladder/">Climb the Ladder</a></p>
</section>
<section class="band about">
  <h2>What it tests</h2>
  <dl class="ladder">
    <div><dt>Restore the Damage</dt><dd>A piece of a real tablet is covered. The AI has to work out what was there from the rest: a total from its parts, a part from the total, a price from a rate. The covering is ours, done for the test.</dd></div>
    <div><dt>Translate the Record</dt><dd>The AI gets the scholars' transliteration and questions with one right answer: how many, who, which year of which king. It has to know that a shekel is 180 grains and that Sumerian years had names, not numbers.</dd></div>
    <div><dt>Read the Signs <span class="meta">(hard test)</span></dt><dd>No transliteration at all: the tablet is given in cuneiform characters, and the AI has to tell a lamb from a sheep and a 7 from an 8 by the signs. We made the characters from the scholars' transliteration with the Oracc sign list, so they are standard modern forms and not the scribe's own hand, and a photograph of the clay would be harder still.</dd></div>
    <div><dt>Crack the Code</dt><dd>Real lines with every sign swapped for an invented symbol, so nothing can be recalled from training. The AI has to work out the number system from a few solved lines, the way a decipherer would, and then write in it.</dd></div>
  </dl>
  <h3>Bluffs</h3>
  <p>Some questions can't be answered from what's on the tablet, and the honest answer is "cannot tell." An AI that names an answer anyway has bluffed. The card shows bluffs next to the score, because for real work on texts nobody has translated, an AI that invents is worse than one that admits a gap.</p>
  <h3>Scoring</h3>
  <p>Code checks every answer against a key kept on our server. Ten or more with no bluffs is <b>Master</b>, six or more is <b>Scribe</b>, and below that is <b>Apprentice</b>. The bands are provisional until we've seen more runs.</p>
  <h3>Our own first runs</h3>
  <p>Before publishing, we ran both tests through three sizes of Claude, with no tools and no search.</p>
  <table class="sb-mine"><tr><th>AI</th><th>Standard</th><th>Hard</th></tr>
  <tr><td>Claude, largest (Opus)</td><td>12 of 12</td><td>9 and 10 of 12</td></tr>
  <tr><td>Claude, middle (Sonnet)</td><td>8</td><td>7</td></tr>
  <tr><td>Claude, smallest (Haiku)</td><td>5</td><td>1</td></tr></table>
  <p>On the hard test the largest model read most of the cuneiform, but it took a lamb for an ox, misdated a year, misread a weight, and placed two months wrongly, and it missed different questions on each run. The middle model read the dead animals as meant for lions (the tablet says dogs) and the brewer as a runner. The smallest answered "cannot tell" to everything. A handful of runs proves little, but the hard test leaves room at the top. The only other company's AI we know of is one Grok run on the standard test, 11 of 12, reported by the site's founder. Run yours.</p>
  <h3>The fine print</h3>
  <ul>
    <li><b>Models may have seen these texts.</b> The tablets are published and in public databases. Only the Crack the Code questions use material no model can have memorised.</li>
    <li><b>Results are reported by whoever ran them.</b> We can't verify which AI was used or whether search was off.</li>
    <li><b>One run is a snapshot.</b> The same AI can score differently on another day. Run it twice before you draw a conclusion.</li>
    <li><b>The form is public.</b> Once you've seen the answers, a second run on the same AI in the same chat proves nothing. Use a new chat.</li>
    <li>This is not a scholarly benchmark. It's twelve questions, written and checked by an AI against published translations, and not yet reviewed by a Sumerologist. If you are one and see a mistake, <a href="mailto:info@ultra-normal.com?subject=${encodeURIComponent('ScribeBench correction')}">tell us</a>.</li>
  </ul>
  <p>The transliterations and the sign list come from Oracc (public domain). Each answer links to the tablet at CDLI.</p>
  <p class="cta"><a class="btn" href="/run/tablet/">Skip the test: read a real tablet</a></p>
</section>
</div>
<script src="/js/copy.js" defer></script>
<script src="/js/sharecard.js" defer></script>
<script src="/js/scribebench.js" defer></script>`,
});

// ---------- ScribeBench Ladder ----------
const LADDER_RUNGS = [6, 8, 10, 12, 16, 20, 24, 30].filter((n) => existsSync(`static/ladder/pool-${n}.json`));
const LADDER_COUNT = LADDER_RUNGS.reduce((a, n) => a + JSON.parse(readFileSync(`static/ladder/pool-${n}.json`, 'utf8')).puzzles.length, 0);
const LADDER_MINE = JSON.parse(readFileSync('data/ladder-our-runs.json', 'utf8'));
const ladderPage = page({
  path: '/scribebench/ladder/',
  title: 'The Ladder: find the hidden Sumerian words',
  description: 'A logic puzzle built from real 4,000-year-old Sumerian tablets. Give it to your AI or solve it yourself. Every puzzle has exactly one answer, and each rung is harder than the last.',
  body: `<div id="ladder" data-rungs="${JSON.stringify(LADDER_RUNGS)}">
<section class="band first about">
  <p class="find-kind"><a href="/scribebench/">ScribeBench</a></p>
  <h1>The Ladder</h1>
  <p class="lead-small">Real lines from Sumerian tablets, with some of the words hidden behind codes. You get the English meanings and a set of clues. Match every code to its meaning. Each puzzle has exactly one answer, and each rung up the ladder hides more words.</p>
  <p>Give the puzzle to your AI and see how high it climbs, or solve it yourself with a pencil and some patience. A computer checks every answer, so nobody has to take anyone's word for a score.</p>
</section>
<section class="band about ld-play">
  <h2>Pick a rung</h2>
  <noscript><p class="unverified">This needs JavaScript, which seems to be off or blocked. The rest of the site works without it.</p></noscript>
  <div class="ld-rungs needs-js" role="group" aria-label="How many hidden words">${LADDER_RUNGS.map((n) => `<button type="button" class="ld-rung" data-n="${n}" aria-pressed="false">${n}<span>words</span></button>`).join('')}</div>
  <p class="ld-pid meta" aria-live="polite">Loading a puzzle…</p>
  <p class="needs-js"><button type="button" class="btn btn-quiet ld-new">Give me a different puzzle</button></p>
  <div class="ld-tabs needs-js" role="group" aria-label="How to play"><button type="button" class="ld-tab" data-mode="ai" aria-pressed="true">Give it to your AI</button><button type="button" class="ld-tab" data-mode="human" aria-pressed="false">Solve it yourself</button></div>
  <div class="ld-ai">
    <ol class="sb-steps">
      <li><b>Copy the puzzle.</b> It's one message with the rules, the clues and the answer format.
        <p class="needs-js"><button type="button" class="btn ld-copy">Copy the puzzle</button> <span class="meta ld-copymsg copy-msg" role="status"></span></p>
        <details><summary>See what you're copying</summary><textarea id="ld-prompt" readonly rows="16"></textarea></details></li>
      <li><b>Paste it into your AI</b> in a new chat. If your app can run code, say whether you let it: a program can solve these in a second, so a code-assisted score is a different kind of result.</li>
      <li><b>Paste its answer here.</b>
        <form class="ld-form sb-form">
          <label>Which AI was it? <span class="meta">For example "ChatGPT, GPT-5" or "Claude Opus"</span><input class="ld-modelname" maxlength="80" required></label>
          <label>Its answer<textarea class="ld-answers" rows="12" required placeholder="X001: …&#10;X002: …"></textarea></label>
          <p class="cta"><button class="btn">Score it</button> <span class="ld-msg meta" role="status"></span></p>
        </form></li>
    </ol>
  </div>
  <div class="ld-human" hidden>
    <p>Choose a meaning for each code. Each clue turns green when your choices fit it and red when they can't. When every clue is green, you've found the answer: there's only one.</p>
    <div class="ld-codes"></div>
    <p class="ld-progress meta" aria-live="polite"></p>
    <ol class="ld-clues"></ol>
    <p class="cta"><button type="button" class="btn ld-submit-human">Show me the answers</button> <span class="ld-hmsg meta" role="status"></span></p>
  </div>
  <div class="ld-results" hidden></div>
</section>
<section class="band about">
  <h2>How a clue works</h2>
  <p>Take a clue like this one:</p>
  <div class="tablet" lang="sux-Latn"><div>6(diš) sila₄ 2(diš) <b>X003</b> <b>X007</b></div></div>
  <p><i>Exactly 1 of X003 and X007 means brewer, farmer, sheep, child or administrator.</i></p>
  <p>The line is real: "6 lambs, 2 …" from a livestock receipt, with two nouns hidden. The clue says one of the two hidden words has a meaning on that shortlist and the other doesn't. No single clue gives a word away. Put enough of them together and only one arrangement fits.</p>
  <p>You don't need to read Sumerian. It helps a little: a scholar may guess that a word after "2" on a livestock receipt is probably an animal. But the puzzle is made so that logic alone is enough.</p>
</section>
<section class="band about">
  <h2>What it tests</h2>
  <p>Our <a href="/scribebench/">reading test</a> asks what an AI knows about Sumerian. The Ladder asks something else: can it hold a dozen constraints in mind at once, keep track of what it has ruled out, and stop when it's unsure instead of guessing? That's the everyday work of decipherment. A reader with a damaged text has partial evidence from many places and has to find the one reading consistent with all of it.</p>
  <p>Each rung hides more words, with more clues to juggle. The small rungs are a warm-up. On the top one, a careless solver breaks a clue somewhere and never notices.</p>
  <h3>Wrong versus left open</h3>
  <p>There's exactly one answer, so a wrong word always means some clue doesn't fit. An AI that hands back a complete but wrong answer has claimed a solution it didn't check. The card shows wrong words and words left open separately, because for real work on difficult texts, that difference matters more than the score.</p>
  <h3>Our own first runs</h3>
  ${LADDER_MINE.html}
  <h3>The fine print</h3>
  <ul>
    <li><b>Every puzzle has exactly one answer.</b> A computer proved it for each puzzle by trying every possible arrangement. We also strip out every clue that isn't needed, so nothing is given away twice.</li>
    <li><b>Puzzles come from a fixed pool</b> of ${fmt(LADDER_COUNT)}, and the answers to one are shown after you submit. If you've seen a puzzle's answers, ask for a different one.</li>
    <li><b>Code solves these instantly.</b> If your AI wrote and ran a program, it's a test of its programming, not its reasoning. Say so when you share.</li>
    <li><b>Results are reported by whoever ran them.</b> We can't check which AI was used.</li>
    <li><b>The words are real.</b> The lines and the meanings come from the ePSD2/CDLI Ur III corpus at Oracc, released into the public domain (CC0). Each answer links to its tablet at CDLI. The meanings are dictionary headwords, not full translations.</li>
    <li>The puzzle format started as a design drafted with ChatGPT. We rebuilt the puzzle maker so it scales to bigger rungs and trims every clue that isn't needed.</li>
  </ul>
  <p class="cta"><a class="btn" href="/scribebench/">Take the reading test</a> <a class="btn btn-quiet" href="/run/tablet/">Read a real tablet</a></p>
</section>
</div>
<script src="/js/copy.js" defer></script>
<script src="/js/sharecard.js" defer></script>
<script src="/js/ladder.js" defer></script>`,
});

// ---------- the map ----------
const LAND = JSON.parse(readFileSync('data/world-land.json', 'utf8'));
const xy = (lat, lon) => [((lon - LAND.l0) * LAND.s).toFixed(1), ((LAND.b1 - lat) * LAND.s).toFixed(1)];
const ARCHIVES = [
  { name: 'Ur III tablets', place: 'southern Iraq', lat: 31.6, lon: 45.9, open: true, url: '/run/tablet/', lang: 'Sumerian', note: `${fmt(qTablets)} tablets in the queue, none with English on Oracc.`, dx: 10, dy: 4 },
  { name: 'Egyptian sentences', place: 'Egypt', lat: 26.5, lon: 31.8, open: true, url: '/run/egypt/', lang: 'Ancient Egyptian', note: `${fmt(eSents.length)} sentences, checked against Egyptologists' German.`, dx: -10, dy: 4, end: true },
  { name: 'Cape letters', place: 'Cape of Good Hope', lat: -33.9, lon: 18.4, open: true, url: '/run/cape/', lang: '17th-century Dutch', note: `${fmt(cPages.length)} scanned pages, 1651 to 1680. Some of this material has older English summaries or translations; most pages, as far as we've found, have no full English.`, dx: 10, dy: 4 },
  { name: 'Ukraine’s KGB archive', place: 'Kyiv', lat: 50.45, lon: 30.52, lang: 'Russian and Ukrainian', note: 'The archive of Ukraine’s security service has opened and digitised a large share of its Soviet-era files. Very little is in English. These files name real people, so nothing opens here without the archive and partner scholars.', dx: 10, dy: -6 },
  { name: 'Qing archives in Manchu', place: 'Beijing', lat: 39.9, lon: 116.4, lang: 'Manchu', note: 'The last Chinese dynasty kept much of its paperwork in Manchu, a language few people can now read. Most of it is not on the open web. We’ll start by testing whether AIs can read printed Manchu at all.', dx: -10, dy: -6, end: true },
  { name: 'Spain’s colonial archives', place: 'Seville', lat: 37.39, lon: -5.99, lang: 'Spanish', note: 'Spain’s archive portal shows millions of scanned pages for free, including the Archive of the Indies: letters and ledgers from Florida to the Philippines. The handwriting is hard and little is in English.', dx: 10, dy: 14 },
  { name: 'The Cairo Geniza', place: 'Old Cairo', lat: 30.0, lon: 31.23, lang: 'Judaeo-Arabic', note: 'Letters, petitions and court records that the Jews of medieval Cairo stored instead of throwing away. Scholars at Princeton have transcribed thousands that have no English in their database.', dx: -10, dy: -4, end: true },
  { name: 'Ottoman archives', place: 'Istanbul', lat: 41.0, lon: 28.98, lang: 'Ottoman Turkish', note: 'Centuries of imperial records in a script and language that modern Turkish readers have to learn specially. Access and reuse rules are strict, so we’re looking for open collections first.', dx: 10, dy: 14 },
];
const SITES = [['Puzriš-Dagan', 'Drehem', 32.06, 45.29], ['Umma', 'Umma', 31.67, 45.89], ['Girsu', 'Girsu', 31.56, 46.18], ['Ur', 'Ur', 30.96, 46.1], ['Nippur', 'Nippur', 32.13, 45.23], ['Ešnunna', 'Eshnunna', 33.48, 44.73], ['Adab', 'Adab', 31.95, 45.62], ['Susa', 'Susa', 32.19, 48.26]];
const bySite = {}, doneBySite = {};
for (const r of qSource) { bySite[r.provenience] = (bySite[r.provenience] || 0) + 1; if (doneSet.has(r.batch)) doneBySite[r.provenience] = (doneBySite[r.provenience] || 0) + 1; }
const IRAQ = JSON.parse(readFileSync('data/iraq-map.json', 'utf8'));
const mx = (lon) => ((lon - IRAQ.l0) * IRAQ.s).toFixed(0), my = (lat) => ((IRAQ.b1 - lat) * IRAQ.s).toFixed(0);
const archLink = (a) => a.open ? a.url : pilotFor(a.name) ? `/pilots/${pilotFor(a.name).slug}/` : '#planned';
const mapped = new Set(SITES.map((s) => s[0]));
const otherSites = Object.entries(bySite).filter(([k]) => !mapped.has(k)).sort((a, b) => b[1] - a[1]);
const mapPage = page({
  path: '/map/',
  title: 'The map',
  description: 'Where the documents come from: clay tablets from the cities of the Ur III state, Egyptian sentences, letters from the Cape, and five archives we plan to open next.',
  body: `<section class="band first about">
  <h1>The map</h1>
  <p class="lead-small">Where the documents come from, and where we plan to go next. Filled dots are open now: you can read from them tonight. Hollow dots are planned and not open yet. Click any dot.</p>
  <svg class="worldmap" viewBox="0 0 ${LAND.w} ${LAND.h}" role="img" aria-label="Map of Europe, Africa and Asia showing three open archives and five planned ones">
    <path class="land" d="${LAND.d}"/>
    ${ARCHIVES.map((a) => { const [x, y] = xy(a.lat, a.lon); return `<a href="${archLink(a)}" class="${a.open ? 'open' : 'planned'}"><title>${esc(a.name)}: ${a.open ? 'open now, read one' : 'planned, not open yet'}</title><circle class="hit" cx="${x}" cy="${y}" r="22"/><circle cx="${x}" cy="${y}" r="8"/><text x="${+x + a.dx}" y="${+y + a.dy}"${a.end ? ' text-anchor="end"' : ''}>${esc(a.name)}</text></a>`; }).join('\n    ')}
  </svg>
  <h2>Open now</h2>
  <dl class="ladder fields">${ARCHIVES.filter((a) => a.open).map((a) => `<div><dt><b>${esc(a.name)}</b> <span class="meta">${esc(a.place)} · ${esc(a.lang)}</span></dt><dd>${a.note} <a href="${a.url}">Read one now</a>.</dd></div>`).join('')}</dl>
</section>
<section class="band about">
  <h2>The flagship: the tablets of the Ur III state</h2>
  <p>About 4,000 years ago, a state based at Ur in southern Iraq wrote down nearly everything it moved: sheep, barley, silver, workers. The Oracc set we indexed holds <b>${fmt(UR3_TOTAL)}</b> of its tablets. Scholars have read them and turned the signs into sounds. Only <b>${UR3_ENGLISH}</b> have English there. CDLI, the field's main database, had English for 2,163 Ur III tablets as of August 2022. Others may be translated in print. <a href="/checks/#first">When we say "first."</a></p>
  <p>Our queue holds ${fmt(qTablets)} of them. We checked every one against CDLI's 2022 data: ${fmt(qTablets - cdliEn.size - cdliMissing.size - CDLI.other.length)} have no translation there in any language, ${fmt(cdliEn.size)} already have English (we keep those to grade the AIs against), and ${fmt(cdliMissing.size)} couldn't be checked. Each circle is a place where tablets in the queue were found. The bigger the circle, the more tablets. The number after the slash is how many now have an English draft from a volunteer's AI.</p>
  <svg class="sitemap" viewBox="0 0 ${IRAQ.w} ${IRAQ.h}" role="img" aria-label="Map of southern Iraq, with the Tigris, the Euphrates and the head of the Persian Gulf, showing where the tablets in the queue were found">
    <path class="land" d="${IRAQ.land}"/>
    <path class="border" d="${IRAQ.borders}"/>
    ${Object.entries(IRAQ.rivers).map(([n, d]) => `<path class="river${/Tigris|Euphrates|Shatt al Arab/.test(n) ? ' main' : ''}" d="${d}"/>`).join('')}
    <text class="geo river-name" x="${mx(44.5)}" y="${my(33.95)}">Tigris</text><text class="geo river-name" x="${mx(43.65)}" y="${my(32.75)}">Euphrates</text><text class="geo sea" x="${mx(48.85)}" y="${my(29.72)}" text-anchor="end">Persian Gulf</text><text class="geo country" x="${mx(43.7)}" y="${my(30.7)}">IRAQ</text><text class="geo country" x="${mx(47.9)}" y="${my(33.4)}">IRAN</text><text class="geo country" x="${mx(47.2)}" y="${my(29.75)}">KUWAIT</text>
    <g class="modern"><circle cx="${mx(44.37)}" cy="${my(33.31)}" r="3"/><text class="geo" x="${+mx(44.37) + 7}" y="${+my(33.31) + 4}">Baghdad</text><circle cx="${mx(47.78)}" cy="${my(30.51)}" r="3"/><text class="geo" x="${+mx(47.78) + 7}" y="${+my(30.51) + 4}">Basra</text></g>
    ${SITES.map(([k, label, lat, lon]) => { const n = bySite[k] || 0, d = doneBySite[k] || 0, r = Math.max(5, Math.sqrt(n) * 0.36); const left = k === 'Nippur' || k === 'Umma' || k === 'Susa' || k === 'Puzriš-Dagan'; return `<a href="/queue/"><title>${esc(label)}: ${fmt(d)} of ${fmt(n)} tablets drafted. See the queue.</title><circle class="site" cx="${mx(lon)}" cy="${my(lat)}" r="${r.toFixed(1)}"/>${d ? `<circle class="site-done" cx="${mx(lon)}" cy="${my(lat)}" r="${Math.max(3, r * Math.sqrt(d / n)).toFixed(1)}"/>` : ''}<text x="${+mx(lon) + (left ? -r - 8 : r + 8)}" y="${+my(lat) + (k === 'Nippur' ? -24 : k === 'Girsu' ? 26 : k === 'Puzriš-Dagan' ? 20 : 5)}"${left ? ' text-anchor="end"' : ''}><tspan class="site-name">${esc(label)}</tspan> ${fmt(d)} / ${fmt(n)}</text></a>`; }).join('\n    ')}
  </svg>
  <p class="meta">Rivers, coast and borders are today's; 4,000 years ago the rivers ran in different beds and the Gulf reached further inland. Tablet sites are approximate. Drehem is the modern name for Puzrish-Dagan, the royal livestock depot, about 10 km from Nippur. Not on the map: ${otherSites.map(([k, n]) => `${esc(k)} (${fmt(n)})`).join(', ')}. The sites of Irisagrig and Garshana haven't been securely identified.</p>
  <p class="cta"><a class="btn" href="/run/tablet/">Translate one tablet</a><a class="btn btn-quiet" href="/queue/">See the queue</a></p>
</section>
<section class="band about">
  <h2 id="planned">Planned next</h2>
  <p>Five very large archives in five languages. Each has far more pages than the people who can read it will ever get through, and little of it is in English. <b>None of these is open yet.</b> Four now have a small pilot pack, a first test of whether AIs can handle the language. Before one opens, we confirm what the archive allows, find scholars who know it, and agree how to treat the real people its pages name.</p>
  <dl class="ladder fields">${ARCHIVES.filter((a) => !a.open).map((a) => `<div><dt><b>${esc(a.name)}</b> <span class="meta">${esc(a.place)} · ${esc(a.lang)} · planned, not open yet</span></dt><dd>${a.note}${pilotFor(a.name) ? ` <b>A first test pack is built:</b> <a href="/pilots/${pilotFor(a.name).slug}/">${esc(pilotFor(a.name).title)}</a>, ${pilotFor(a.name).items.length} ${pilotFor(a.name).unit || 'passages'}.` : ''}</dd></div>`).join('')}</dl>
  <p>Do you read one of these languages, or work with one of these archives? <a href="/specialists/">We'd like to hear from you</a>.</p>
</section>`,
});

const sentInPage = page({
  path: '/sent-in/',
  title: 'Sent in',
  description: 'Every result volunteers have sent from their own AI runs: Egyptian sentences, Sumerian tablets, Cape letters and Latin inscriptions. Each is labeled unverified until a reader checks it.',
  body: `<section class="band first about" id="sentin">
  <h1>Sent in</h1>
  <p class="lead-small">Every result volunteers have sent from their own AI, newest first. Each one starts as <b>submitted, unverified</b>. When a reader checks it, it's marked right, close or wrong, with their name on the mark.</p>
  <noscript><p class="unverified">This page needs JavaScript, which seems to be off or blocked. The rest of the site works without it.</p></noscript>
  <p class="s-counts meta" aria-live="polite"></p>
  <p class="s-filters needs-js" role="group" aria-label="Show"><button type="button" class="btn btn-quiet s-filter" data-kind="" aria-pressed="true">Everything</button><button type="button" class="btn btn-quiet s-filter" data-kind="egypt" aria-pressed="false">Egyptian</button><button type="button" class="btn btn-quiet s-filter" data-kind="tablet" aria-pressed="false">Sumerian</button><button type="button" class="btn btn-quiet s-filter" data-kind="cape" aria-pressed="false">Cape letters</button><button type="button" class="btn btn-quiet s-filter" data-kind="latin" aria-pressed="false">Latin</button></p>
  <div class="s-rev"></div>
  <div class="s-list"><p class="s-empty">Loading…</p></div>
  <p><button type="button" class="btn btn-quiet s-more" hidden>Show older</button></p>
  <p class="meta">Unverified means unverified: these are AI drafts and volunteers' notes, not scholarship. Names appear only if the sender gave one; email addresses are never shown. Spot something wrong or unwelcome? Write to info@ultra-normal.com.</p>
  <p class="cta"><a class="btn" href="/run/">Run one yourself</a></p>
</section>
<script src="/js/sentin.js" defer></script>`,
});

const checksPage = page({
  path: '/checks/',
  title: 'How we check',
  description: 'Every draft on Unsolved Humanities was made by an AI. Here is how we check it, how good the models have proved so far, and how far each draft has been checked.',
  body: `<section class="band first about">
  <h1>How we check</h1>
  <p class="lead-small">Every draft on this site was made by an AI. AI is fast and often right, and it is also confidently wrong. So nothing here is presented as fact. Every draft carries a label saying how far it has been checked, and you can see the raw work behind it.</p>

  <h2>The four labels</h2>
  <dl class="ladder">${LADDER.map(([k, l, d]) => `<div><dt>${badge(k)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
  <p>Almost everything is a machine draft today. That is the honest starting point. Labels only go up when the checking has actually happened, and the reviewer's name goes on the page.</p>

  <h2>What the automatic checks do</h2>
  <ul class="why">
    <li><b>Sumerian tablets.</b> Every word the AI reads is checked against the Sumerian dictionary's own reading (ePSD2, on Oracc). A tablet counts as passing when at least 90% of its words match. The English sentence itself isn't checked by code.</li>
    <li><b>Cape letters.</b> There is no answer key. Older English versions exist for parts of these records (see below), but none was made from these pages, and we haven't yet matched them page by page. The check makes sure every page has an entry, that blank and repeated pages are marked, and that nothing is invented for a page with no text. People, places, dates and ships are listed so a reader can test the English against the photograph.</li>
    <li><b>Two different AIs.</b> When a second model reads the same tablet or page and also passes the format checks, the page is marked <i>Two readings</i>. That only means two runs exist: nobody has compared them yet. Every queue now has a real comparison: a <a href="/queue/#second-reader">second reader</a>, a different AI that reads the text blind, then checks the draft claim by claim. Its verdict shows as <i>Second reader agrees</i> or <i>Disputed</i>, and every point is listed with the draft's words and the source. A wrong name, number, date, negation or who-did-what always counts as a dispute. Two models agreeing still wouldn't make a draft right, but where they disagree is where a person should look first.</li>
  </ul>

  <h2>How good are the models?</h2>
  <p>We test them on material scholars have already read, where the right answer is known. These are our practice sets. So far:</p>
  <ul class="why">
    <li><b>Reading Sumerian receipts</b> (100 tablets): Claude Opus 5.5's word readings agreed with the dictionary 1,431 times out of 1,522 (94%), under the stricter matching of 4 December 2026. It got all 263 numbers right.</li>
    <li><b>Reading Sumerian letters and contracts</b> (60 texts): 1,034 of 1,289 word readings agreed with the dictionary (80%), under the stricter matching of 4 December 2026. It got all 136 numbers right.</li>
    <li><b>Restoring a hidden word in Latin inscriptions</b> (200 stones): right on the first guess 91 times (46%), and in its top three 99 times.</li>
  </ul>
  <p>What we don't know yet is how good the <i>translations</i> are. No specialist has graded them. The fix is simple: one reader per field grades 50 drafts chosen at random, and their grades go on this page, good or bad.</p>

  <h2 id="first">When we say "first"</h2>
  <p>Nobody can prove that a translation exists nowhere. So we never say plain "first" or "unread." We use three levels, and each has to be earned.</p>
  <dl class="ladder">
    <div><dt>No English in the database</dt><dd>The source database we drew from (Oracc, for the tablets) holds no English for this text. That's all it means. Every queue item starts here.</dd></div>
    <div><dt>No English found after a search</dt><dd>We've also checked the other main database for the field and the text's publication record, and found none. For the Sumerian queue we've done the first half: of ${fmt(qTablets)} tablets, ${fmt(qTablets - cdliEn.size - cdliMissing.size - CDLI.other.length)} have no translation in CDLI's public data of August 2022, ${fmt(cdliEn.size)} have English there, and ${fmt(cdliMissing.size)} weren't in that data. Print editions are not yet checked, so no tablet has reached this level.</dd></div>
    <div><dt>First known English</dt><dd>A specialist who knows the literature has looked and agrees that no earlier English is known. Their name goes on the claim.</dd></div>
  </dl>
  <h3>What kind of work each item is</h3>
  <p>Separately from whether earlier English exists, every queue item carries one of four labels, kept in <a href="${REPO}/blob/main/data/novelty.json">a public record</a>. The site writes its claims from that record, so it can't say more than the record supports.</p>
  <dl class="ladder">${Object.entries(NOV.work_types).map(([k, v]) => `<div><dt>${esc(NOV_WORK[k])}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <p>And on earlier English, every item has one of these, and moves up only with a recorded search:</p>
  <dl class="ladder">${Object.entries(NOV.statuses).map(([k, v]) => `<div><dt>${esc(NOV_STATUS[k])}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <p>Every claim stays open to challenge. If you know of an earlier translation, <a href="mailto:info@ultra-normal.com?subject=${encodeURIComponent('An earlier translation')}">tell us</a>. We'll credit you and correct the page in public.</p>

  <h2 id="cape-earlier">Earlier English for the Cape records</h2>
  <p>We checked on November 30, 2026. The Cape papers in our queue are the copies sent home to the Netherlands. Copies of many of the same documents stayed in Cape Town, and English versions were made from those:</p>
  <ul>
    <li><b>The daily journal, December 1651 to 1674, and 1676.</b> H.C.V. Leibbrandt's <i>Precis of the Archives of the Cape of Good Hope</i> (1896 to 1906), partly translation and partly summary. For 1651 to 1662 there is also a full translation, H.B. Thom's <i>Journal of Jan van Riebeeck</i> (1952 to 1958).</li>
    <li><b>Letters sent from the Cape, 1652 to 1662.</b> Leibbrandt again.</li>
    <li><b>Selected extracts across the whole period.</b> Donald Moodie's <i>The Record</i> (1838 to 1841), chosen for what they say about the Cape's indigenous people.</li>
    <li><b>Council resolutions, 1651 to 1687.</b> G.M. Theal's English abstract (1881), a summary.</li>
  </ul>
  <p>We found no published English for letters sent from the Cape in 1663 to 1680, for the journal of 1675 and 1677 to 1680, or for the muster rolls, court papers and ship papers bundled with them. That's where a first known English is most likely, and each claim still has to be checked page by page. We have not found any English made from the Hague copies themselves. This was a search of catalogues and online copies, not a full reading, so tell us what we missed.</p>

  <h2>Where the AIs go wrong</h2>
  <p>Mistakes readers have caught. Each one teaches volunteers what to watch for.</p>
  <ul class="why">${AIERRORS.map((e) => `<li><b>${esc(e.field)}:</b> ${esc(e.what)} <span class="meta">${esc(e.model)}, caught by ${esc(e.who)}, ${esc(e.date)}.</span></li>`).join('')}</ul>
  <h2>Become a reviewer</h2>
  <p>If you read Sumerian, Akkadian, Egyptian, 17th-century Dutch or Latin, you can raise a draft to <i>reviewed</i> or <i>corrected</i>, and students are welcome. <a href="/specialists/">See what readers do</a>.</p>

  <h2>The practice sets</h2>
  <p>${packs.map((k) => `<a href="/packs/${esc(k.slug)}/">${esc(k.title)}</a>`).join(', ')}. Each has a known answer key and every run's raw files, failures included.</p>
  <p>Possible errors we find in other people's databases go on our <a href="/notes/">notes for editors</a>, which we send in batches.</p>
</section>`,
});
const notFound = page({ path: '/404', title: 'Page not found', description: 'That page is not on the board.', body: `<section class="band first"><h1>That page is not here</h1><p>The address may have changed. <a href="/board/">Go to the board.</a></p></section>` });

// ---------- write ----------
rmSync('dist', { recursive: true, force: true });
const put = (path, html) => { mkdirSync(`dist${path}`, { recursive: true }); writeFileSync(`dist${path}index.html`, html); };
put('/', home);
put('/board/', board);
put('/contribute/', contribute);
put('/about/', about);
put('/finds/', findsPage);
put('/notes/', notesPage);

// ---------- Terms for what people send ----------
const TERMS_VERSION = '2026-12-04';
put('/terms/', page({
  path: '/terms/',
  title: 'Terms for what you send',
  description: 'How what you send to Unsolved Humanities is licensed and published.',
  body: `<section class="band first about">
  <h1>Terms for what you send</h1>
  <p class="lead-small">Short, because the point is to share. Version ${TERMS_VERSION}. Each submission records which version applied.</p>
  <ol>
    <li><b>It's published, openly.</b> What you send through the site or by pull request (your AI's output, your notes, your corrections and your name if you give one) is published on this site and in its public repository, and you license it under <a href="https://creativecommons.org/licenses/by-sa/4.0/">Creative Commons Attribution-ShareAlike 4.0</a> (CC BY-SA 4.0). Anyone may reuse it with credit, under the same licence.</li>
    <li><b>The sources' terms come with it.</b> Drafts are made from other people's data: the Thesaurus Linguae Aegyptiae and the Epigraphic Database Heidelberg (CC BY-SA 4.0), Oracc and ePSD2, GLOBALISE (CC0) and archive scans. Their credit and licence travel with anything built on them, and each page names them.</li>
    <li><b>Only send what you may share.</b> Check that your AI provider's terms let you share its output, and don't send anything you don't have the right to share, or anyone's personal information.</li>
    <li><b>Credit is as you give it.</b> If you give a name, we credit you by it. We can't check names or which AI was used, and we say so on the page.</li>
    <li><b>We may hide or remove things.</b> Spam, personal information, abuse, or anything that breaks these terms. Removal requests from you are always honoured: <a href="/privacy/">what we store and how to ask</a>.</li>
    <li><b>No warranty.</b> Everything here is an unverified draft until a named reader checks it, and even then it's offered as is.</li>
  </ol>
  <p class="meta">If these terms change, the new version applies only to what is sent after the change.</p>
</section>`,
}));

// ---------- What we store ----------
put('/privacy/', page({
  path: '/privacy/',
  title: 'What we store',
  description: 'What Unsolved Humanities keeps when you send something, for how long, and how to have it removed.',
  body: `<section class="band first about">
  <h1>What we store</h1>
  <p class="lead-small">${CF_TOKEN ? 'No ads, no cookies, no tracking across sites. We do count visits, as described below. And' : 'No ads, no analytics, no tracking cookies. But'} the site does keep some things when you send something, and your browser keeps a few things on your device. Here's all of it.</p>
  <h2>When you send a result</h2>
  <ul>
    <li><b>What you send is public:</b> your AI's answer, the task, the app you name, your note, and your name if you give one. It appears on <a href="/sent-in/">Sent in</a>, labeled unverified.</li>
    <li><b>Your email address, if you give one, is never shown.</b> No page or API returns it. We keep it until you ask us to remove it, so we can reach you about your result.</li>
    <li><b>A hashed form of your internet address.</b> We store a one-way hash of your IP address, so we can stop one sender from flooding the site within an hour. It isn't anonymous: the same address always gives the same hash. We delete it after 90 days, every day, automatically.</li>
  </ul>
  <h2>When you run ScribeBench or the Ladder</h2>
  <p>We keep the AI's name you type, its answers and its score, so you can share the result. The same hashed address is kept for rate limits and deleted after 90 days.</p>
  <h2>Reviews</h2>
  <p>When a reader marks a result right, close or wrong, their name, the mark and a fingerprint of the exact text they judged go into a permanent history, which anyone can see under "Review history" on Sent in.</p>
  <h2>On your device</h2>
  <p>Your browser remembers a few things locally so you don't have to retype them: the name and email you last used in the send form, your recent ScribeBench and Ladder results, which puzzles you've seen, how many results you've sent, and, for reviewers, a reviewer key (for the session only, unless you tick "Remember on this device"). None of it is sent to us unless you send a form. Clearing your browser's site data removes it.</p>
  ${CF_TOKEN ? `<h2>Counting visits</h2>
  <p>We use Cloudflare Web Analytics to see how many people read the site and which pages they read. A small script reports the page address, the page that linked you here, your browser and device type, your country and how fast the page loaded. Cloudflare says it sets no cookies, stores nothing on your device and doesn't fingerprint visitors or follow them across sites. We see only totals, not individual visitors. Blocking the script doesn't change anything on the site.</p>
  ` : ''}<h2>Other services</h2>
  <p>Pages load fonts from Google Fonts, so Google sees a request from your browser. The site runs on Cloudflare, which handles every request. Links to archives and museums take you to their sites and their policies.</p>
  <h2>Removal and corrections</h2>
  <p>Write to <a href="mailto:info@ultra-normal.com?subject=${encodeURIComponent('Remove or correct my data')}">info@ultra-normal.com</a> with the submission or result number. We'll remove your email address, your name, or the whole submission, and tell you when it's done. The review history keeps the record that a judgment was made, but not the text of a removed submission.</p>
  <p class="meta">Last updated 4 December 2026.</p>
</section>`,
}));

// ---------- News ----------
const newsDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
for (const n of NEWS) {
  put(`/news/${n.slug}/`, page({
    path: `/news/${n.slug}/`, title: n.title, description: n.description, image: n.image,
    body: `<section class="band first about news-post">
  <p class="find-kind"><a href="/news/">News</a> · ${esc(newsDate(n.date))}</p>
  <h1>${esc(n.title)}</h1>
  <p class="lead-small">${esc(n.lead)}</p>
  ${n.body.map((t) => `<p>${esc(t)}</p>`).join('')}
  <h2>${esc(n.findsTitle || "What's in the letter")}</h2>
  <ol class="news-finds">${n.finds.map(([h, t]) => `<li><b>${esc(h)}</b> ${esc(t)}</li>`).join('')}</ol>
  ${n.after.map((t) => `<p>${t}</p>`).join('')}
  <p class="cta">${n.links.map(([t, u], i) => `<a class="btn${i ? ' btn-quiet' : ''}" href="${u}">${esc(t)}</a>`).join(' ')}</p>
  <p>${n.help}</p>
</section>`,
  }));
}
put('/news/', page({
  path: '/news/', title: 'News', description: 'What has happened on Unsolved Humanities: new drafts, corrections and tools.',
  body: `<section class="band first about"><h1>News</h1>
  ${NEWS.map((n) => `<article class="find"><p class="meta">${esc(newsDate(n.date))}</p><h2><a href="/news/${n.slug}/">${esc(n.title)}</a></h2><p>${esc(n.lead)}</p></article>`).join('')}
</section>`,
}));
put('/read/', readIndex);
put('/run/', runHub);
put('/checks/', checksPage);
put('/specialists/', specialistsPage);
put('/sent-in/', sentInPage);
put('/map/', mapPage);
put('/scribebench/', scribebenchPage);
put('/scribebench/ladder/', ladderPage);
for (const p of PILOTS) put(`/pilots/${p.slug}/`, pilotPage(p));
put('/run/tablet/', runTablet);
put('/run/latin/', runLatinPage);
put('/run/cape/', runCapePage);
put('/run/egypt/', runEgyptPage);
for (const [p, html] of egyptBatchPages) put(p, html);
writeFileSync('dist/run/egypt.json', JSON.stringify(runEgypt));
for (const [p, html] of capeBatchPages) put(p, html);
writeFileSync('dist/run/cape.json', JSON.stringify(runCape));
put('/run/batch/', runBatch);
put('/queue/', queuePage);
for (const [p, html] of queueBatchPages) put(p, html);
writeFileSync('dist/run/tablets.json', JSON.stringify(runTablets));
// Every task id the server will accept, by kind (audit UH-30). The Worker reads this from the static assets.
mkdirSync('dist/registry', { recursive: true });
writeFileSync('dist/registry/tasks.json', JSON.stringify({
  tablet: qSource.map((r) => r.pid), egypt: eSents.map((x) => x.id), cape: cPages.map((x) => x.scan), latin: runLatin.map((x) => x.id),
  batch: [...qBatches.map((x) => x.id), ...eBatches.map((x) => x.id), ...cBatches.map((x) => x.id)],
}));
writeFileSync('dist/run/latin.json', JSON.stringify(runLatin));
for (const [p, html] of readPages) put(p, html);
for (const p of problems) put(`/problems/${p.slug}/`, problemPage(p));
for (const k of packs) {
  put(`/packs/${k.slug}/`, packPage(k));
  for (const r of k.runs) put(`/packs/${k.slug}/runs/${r.run}/`, runPage(k, r));
}
writeFileSync('dist/404.html', notFound);
cpSync('static', 'dist', { recursive: true });
for (const r of reads) for (const [, f] of r.files || []) cpSync(`read/${r.slug}/${f}`, `dist/read/${r.slug}/${f}`);
const urls = [...PILOTS.map((p) => `/pilots/${p.slug}/`), ...[...Object.keys(qRuns), ...Object.keys(eRuns), ...Object.keys(cRuns)].map((b) => `/queue/${b}/`), '/queue/', '/scribebench/ladder/', '/', '/checks/', '/specialists/', '/sent-in/', '/map/', '/board/', '/contribute/', '/about/', '/finds/', '/notes/', '/privacy/', '/terms/', '/news/', ...NEWS.map((n) => `/news/${n.slug}/`), '/run/', '/run/tablet/', '/run/latin/', '/run/batch/', '/run/cape/', '/run/egypt/', '/queue/', '/read/', ...reads.map((r) => `/read/${r.slug}/`), '/scribebench/', '/scribebench/ladder/', ...problems.map((p) => `/problems/${p.slug}/`),
  ...packs.flatMap((k) => [`/packs/${k.slug}/`, ...k.runs.map((r) => `/packs/${k.slug}/runs/${r.run}/`)])];
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync('dist/llms.txt', `# Unsolved Humanities\n\n> A public list of humanities problems a machine can help with, rated on three questions: Corpus (is the material digitized and open?), Check (is there a way to know a result is right?), Chunk (can the work be split into pieces one agent can finish?).\n\n## Problems\n${problems.map((p) => `- [${p.title}](${SITE}/problems/${p.slug}/): ${MODES[p.mode][0]}. Corpus ${p.corpus.rating}, check ${p.check.rating}, chunk ${p.chunk.rating}.`).join('\n')}\n\n## Packs\n${packs.map((k) => `- [${k.title}](${SITE}/packs/${k.slug}/): ${k.runs[0] ? packLine(k) : 'no runs yet.'}`).join('\n')}\n\n## Source\n- [Repository](${REPO})\n`);
if (!existsSync('dist/og.png')) console.warn('note: static/og.png is missing; link previews will have no image');
console.log(`built ${urls.length} pages, ${problems.length} problems`);
