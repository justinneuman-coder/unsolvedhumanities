// Unsolved Humanities: the submission box.
// Static pages come from dist/ (the ASSETS binding). This Worker only answers /api/*.
//
//   POST /api/submit             save a trial-run result (no login; status "unverified")
//   GET  /api/submissions        public list (newest first). ?item=E0370-17 ?kind=egypt ?limit=50
//   GET  /api/submissions/:id    one submission
//   POST /api/review             reviewer marks a submission. Needs a reviewer key (header X-Reviewer-Key).
//   POST /api/scribebench/ladder/grade   grade a Ladder puzzle; GET /api/scribebench/ladder/run/:id
//   GET  /api/submissions/:id/history   every review judgment of a submission, oldest first
//   GET  /api/whoami             checks a reviewer key, returns the reviewer's name
//
// Emails are stored but never returned by any endpoint. Reviewer keys are stored only as SHA-256 hashes.

import { grade } from './scribebench.js';
import SB_SUX_A from '../data/scribebench-sux-a.json';
import SB_SUX_B from '../data/scribebench-sux-b.json';
import SB_SUX_B_KEYS from '../data/scribebench-sux-b.keys.json';
import { parseLadder, gradeLadder } from './ladder.js';
import LADDER_KEYS from '../data/ladder-keys.enc.json';

const SB_FORMS = { 'sux-a': SB_SUX_A, 'sux-b': SB_SUX_B };
const SB_ENC = { 'sux-b': SB_SUX_B_KEYS };
const b64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
// Keys come from the sb_keys table, or from an encrypted file in the repo whose secret is in the sb_secret table.
async function sbSecret(env) {
  const sec = await env.DB.prepare("SELECT v FROM sb_secret WHERE k = 'keys'").first();
  if (!sec) return null;
  const raw = Uint8Array.from(sec.v.match(/../g).map((h) => parseInt(h, 16)));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}
async function sbKeys(formId, env) {
  const rows = (await env.DB.prepare('SELECT n, spec FROM sb_keys WHERE form = ?').bind(formId).all()).results;
  if (rows.length) return Object.fromEntries(rows.map((r) => [r.n, JSON.parse(r.spec)]));
  const enc = SB_ENC[formId];
  if (!enc) return {};
  const sec = await env.DB.prepare("SELECT v FROM sb_secret WHERE k = 'keys'").first();
  if (!sec) return {};
  const raw = Uint8Array.from(sec.v.match(/../g).map((h) => parseInt(h, 16)));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
const TERMS_VERSION = '2026-12-04'; // must match /terms/ in build.mjs
const KINDS = new Set(['latin', 'tablet', 'cape', 'egypt', 'batch', 'other']);
const STATUSES = new Set(['unverified', 'right', 'close', 'wrong', 'hidden']);
const MAX = { answer: 60000, note: 8000, app: 200, name: 120, email: 200, item: 80, verdict: 200, review_note: 4000 };
const PUBLIC_COLS = 'id, created_at, kind, item, app, verdict, answer, name, note, status, reviewer, review_note, reviewed_at';

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra },
  });
}
const err = (msg, status = 400) => json({ ok: false, error: msg }, status);
const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
// Read a JSON body, refusing anything over `limit` bytes before parsing it (audit UH-32).
const BODY_LIMIT = { submit: 120000, review: 16000, grade: 64000, ladder: 64000 };
async function readJSON(request, limit) {
  const declared = parseInt(request.headers.get('content-length') || '0', 10);
  if (declared > limit) throw Object.assign(new Error(`That is too big to send (${declared.toLocaleString('en-US')} bytes; the most is ${limit.toLocaleString('en-US')}).`), { status: 413 });
  const text = await request.text();
  const bytes = new TextEncoder().encode(text).length;
  if (bytes > limit) throw Object.assign(new Error(`That is too big to send (${bytes.toLocaleString('en-US')} bytes; the most is ${limit.toLocaleString('en-US')}).`), { status: 413 });
  try { return JSON.parse(text); } catch { throw Object.assign(new Error('Send JSON.'), { status: 400 }); }
}
// A field that is too long is refused with its length, never silently cut (audit UH-31).
function tooLong(b, fields) {
  for (const [k, label] of fields) {
    const v = typeof b[k] === 'string' ? b[k].trim() : '';
    if (v.length > MAX[k]) return `The ${label} is ${v.length.toLocaleString('en-US')} characters; the most we take is ${MAX[k].toLocaleString('en-US')}. Shorten it, or email it to info@ultra-normal.com.`;
  }
  return null;
}

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function reviewerFor(request, env) {
  const key = request.headers.get('x-reviewer-key') || '';
  if (key.length < 16) return null;
  // Revoked or expired keys stop working at once (audit UH-34).
  return env.DB.prepare("SELECT name, field, role FROM reviewers WHERE key_hash = ? AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > strftime('%Y-%m-%dT%H:%M:%SZ','now'))")
    .bind(await sha256(key)).first();
}
// Which field may judge which kind of submission. Editors may judge anything and are the only ones who can hide (UH-22).
const FIELD_OF_KIND = { tablet: 'sumerian', batch: 'sumerian', egypt: 'egyptian', cape: 'cape', latin: 'latin' };
const mayReview = (who, kind, status) => {
  if (who.role === 'editor') return true;
  if (status === 'hidden') return false;
  const f = String(who.field || '').toLowerCase().replace(/[^a-z]/g, '');
  return !!FIELD_OF_KIND[kind] && f === FIELD_OF_KIND[kind];
};

// The task ids the site actually offers, by kind, written by the build (audit UH-30). Cached per isolate.
let TASKS = null;
async function taskSet(env, kind) {
  if (!TASKS) {
    const r = await env.ASSETS.fetch(new Request('https://assets.local/registry/tasks.json'));
    if (!r.ok) return null;
    const d = await r.json();
    TASKS = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, new Set(v)]));
  }
  return TASKS[kind] || null;
}

async function submit(request, env) {
  let b;
  try { b = await readJSON(request, BODY_LIMIT.submit); } catch (e) { return err(e.message, e.status || 400); }
  if (b.website) return json({ ok: true, id: 0 }); // honeypot: bots fill every field
  const long = tooLong(b, [['answer', 'answer'], ['note', 'note'], ['app', 'app name'], ['name', 'name'], ['email', 'email address'], ['item', 'task id'], ['verdict', 'verdict']]);
  if (long) return err(long, 413);
  const kind = KINDS.has(b.kind) ? b.kind : 'other';
  const item = clip(b.item, MAX.item);
  const answer = clip(b.answer, MAX.answer);
  if (!item) return err('Missing the task id.');
  if (kind !== 'other') {
    const known = await taskSet(env, kind);
    if (known && !known.has(item)) return err(`"${item}" isn't one of our ${kind} tasks. Copy the task again from the activity page.`);
  }
  if (answer.length < 5) return err('Paste what your AI said before sending.');
  const email = clip(b.email, MAX.email);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err('That email address looks wrong. Leave it blank if you like.');

  const ip = request.headers.get('cf-connecting-ip') || '';
  const ipHash = ip ? (await sha256(ip + '|uh')).slice(0, 16) : '';
  if (ipHash) {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')").bind(ipHash).first();
    if (recent && recent.n >= 30) return err('That is a lot of sends in one hour. Try again a little later.', 429);
  }
  const r = await env.DB.prepare(
    'INSERT INTO submissions (kind, item, app, verdict, answer, name, email, note, ip_hash, terms_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(kind, item, clip(b.app, MAX.app), clip(b.verdict, MAX.verdict), answer, clip(b.name, MAX.name), email, clip(b.note, MAX.note), ipHash, TERMS_VERSION).run();
  return json({ ok: true, id: r.meta.last_row_id, saved: { answer_chars: answer.length, answer_sha256: await sha256(answer) } });
}

async function list(url, env, reviewer) {
  const p = url.searchParams;
  const limit = Math.max(1, Math.min(200, parseInt(p.get('limit') || '50', 10) || 50));
  const where = [], args = [];
  if (!(reviewer && p.get('all'))) where.push("status != 'hidden'");
  if (p.get('item')) { where.push('item = ?'); args.push(p.get('item')); }
  if (p.get('kind')) { where.push('kind = ?'); args.push(p.get('kind')); }
  if (p.get('status')) { where.push('status = ?'); args.push(p.get('status')); }
  if (p.get('before')) { where.push('id < ?'); args.push(parseInt(p.get('before'), 10) || 0); }
  const sql = `SELECT ${PUBLIC_COLS} FROM submissions ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT ${limit}`;
  const rows = (await env.DB.prepare(sql).bind(...args).all()).results;
  const counts = (await env.DB.prepare("SELECT status, COUNT(*) AS n FROM submissions WHERE status != 'hidden' GROUP BY status").all()).results;
  return json({ ok: true, submissions: rows, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
}

async function review(request, env) {
  const who = await reviewerFor(request, env);
  if (!who) return err('That reviewer key is not recognised.', 403);
  let b;
  try { b = await readJSON(request, BODY_LIMIT.review); } catch (e) { return err(e.message, e.status || 400); }
  const id = parseInt(b.id, 10);
  if (!id) return err('Missing the submission number.');
  if (!STATUSES.has(b.status)) return err('Status must be unverified, right, close, wrong or hidden.');
  if (typeof b.note === 'string' && b.note.trim().length > MAX.review_note) return err(`The note is over ${MAX.review_note.toLocaleString('en-US')} characters.`, 413);
  const cur = await env.DB.prepare('SELECT kind, status, answer FROM submissions WHERE id = ?').bind(id).first();
  if (!cur) return err('No submission with that number.', 404);
  if (!mayReview(who, cur.kind, b.status)) return err(b.status === 'hidden' ? 'Only an editor can hide a submission.' : `Your key is for ${who.field || 'no field'}; this is a ${cur.kind} submission.`, 403);
  const note = clip(b.note, MAX.review_note) || null;
  // Append the judgment to the permanent history first, tied to a fingerprint of the exact text judged (UH-21).
  await env.DB.prepare('INSERT INTO review_events (submission_id, reviewer, role, field, prev_status, new_status, note, answer_sha256) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, who.name, who.role || 'reviewer', who.field || null, cur.status, b.status, note, await sha256(cur.answer || '')).run();
  await env.DB.prepare(
    "UPDATE submissions SET status = ?, reviewer = ?, review_note = ?, reviewed_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?"
  ).bind(b.status, b.status === 'unverified' ? null : who.name, note, id).run();
  return json({ ok: true, id, status: b.status, reviewer: who.name });
}

async function history(id, env) {
  const rows = (await env.DB.prepare('SELECT at, reviewer, role, field, prev_status, new_status, note, substr(answer_sha256, 1, 12) AS text_fingerprint FROM review_events WHERE submission_id = ? ORDER BY id').bind(id).all()).results;
  return json({ ok: true, id, events: rows });
}

// ---- ScribeBench: POST /api/scribebench/grade, GET /api/scribebench/run/:id ----
async function sbGrade(request, env) {
  let b;
  try { b = await readJSON(request, BODY_LIMIT.grade); } catch (e) { return err(e.message, e.status || 400); }
  const form = SB_FORMS[b.form];
  if (!form) return err('No such test form.');
  if (typeof b.answers === 'string' && b.answers.length > 8000) return err(`That answer is ${b.answers.length.toLocaleString('en-US')} characters; the most we take is 8,000. Paste just the twelve answer lines.`, 413);
  const text = clip(b.answers, 8000);
  if (text.length < 10) return err('Paste your AI\'s answers first.');
  const keys = await sbKeys(b.form, env);
  if (Object.keys(keys).length !== form.items.length) return err('The answer key is not loaded yet. Try again shortly.', 503);
  const g = grade(keys, form.items, text);
  if (g.answered < 3) return err('We could not find numbered answers in that text. Each line should look like "1: 22".');
  const ip = request.headers.get('cf-connecting-ip') || '';
  const ipHash = ip ? (await sha256(ip + '|uh')).slice(0, 16) : '';
  if (ipHash) {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM sb_runs WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')").bind(ipHash).first();
    if (recent && recent.n >= 40) return err('That is a lot of runs in one hour. Try again a little later.', 429);
  }
  const model = clip(b.model, 80) || 'Unnamed AI';
  const search = ['off', 'on', 'unknown'].includes(b.search) ? b.search : 'unknown';
  const bits = g.rows.map((r) => (r.ok ? '1' : r.bluff ? 'B' : '0')).join('');
  const r = await env.DB.prepare('INSERT INTO sb_runs (form, model, score, total, bluffs, bits, answers, search, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(b.form, model, g.score, g.total, g.bluffs, bits, text, search, ipHash).run();
  return json({ ok: true, id: r.meta.last_row_id, form: b.form, model, search, ...g });
}
async function sbRun(id, env) {
  const row = await env.DB.prepare('SELECT id, created_at, form, model, score, total, bluffs, bits, search FROM sb_runs WHERE id = ?').bind(id).first();
  if (!row) return err('Not found.', 404);
  const form = SB_FORMS[row.form], rungs = {};
  if (form) form.items.forEach((it, i) => { const x = rungs[it.rung] || (rungs[it.rung] = { ok: 0, of: 0 }); x.of++; if (row.bits[i] === '1') x.ok++; });
  const band = row.score >= 10 && row.bluffs === 0 ? 'Master' : row.score >= 6 ? 'Scribe' : 'Apprentice';
  return json({ ok: true, run: { ...row, rungs, band } });
}

// ---- ScribeBench Ladder: POST /api/scribebench/ladder/grade, GET /api/scribebench/ladder/run/:id ----
async function ladderKey(id, env) {
  const e = LADDER_KEYS.items[id];
  if (!e) return null;
  const key = await sbSecret(env);
  if (!key) return null;
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function ladderGrade(request, env) {
  let b;
  try { b = await readJSON(request, BODY_LIMIT.ladder); } catch (e) { return err(e.message, e.status || 400); }
  const id = String(b.puzzle || '').slice(0, 40);
  const k = await ladderKey(id, env);
  if (!k) return err('That puzzle is not in our pool. Load a new one.', 404);
  const codes = Object.keys(k.key);
  const mode = b.mode === 'human' ? 'human' : 'ai';
  let answers;
  if (b.answers && typeof b.answers === 'object') answers = parseLadder(JSON.stringify(b.answers), codes);
  else if (typeof b.answers === 'string' && b.answers.length > 20000) return err('That answer is over 20,000 characters. Paste just the lines that look like "X001: river".', 413);
  else answers = parseLadder(clip(b.answers, 20000), codes);
  if (Object.keys(answers).length < Math.min(2, codes.length)) return err('We could not find answers in that text. Each line should look like "X001: river".');
  const g = gradeLadder(k.key, k.choices, answers);
  const ip = request.headers.get('cf-connecting-ip') || '';
  const ipHash = ip ? (await sha256(ip + '|uh')).slice(0, 16) : '';
  if (ipHash) {
    const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM sb_ladder_runs WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 hour')").bind(ipHash).first();
    if (recent && recent.n >= 60) return err('That is a lot of runs in one hour. Try again a little later.', 429);
  }
  const model = mode === 'human' ? 'A person' : (clip(b.model, 80) || 'Unnamed AI');
  const bits = g.rows.map((r) => (r.status === 'ok' ? '1' : r.status === 'skip' ? '?' : '0')).join('');
  const r = await env.DB.prepare('INSERT INTO sb_ladder_runs (puzzle, n, mode, model, score, total, wrong, skipped, bits, answers, ip_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(id, g.total, mode, model, g.score, g.total, g.wrong, g.skipped, bits, JSON.stringify(answers), ipHash).run();
  return json({ ok: true, id: r.meta.last_row_id, puzzle: id, mode, model, ...g });
}
async function ladderRun(id, env) {
  const row = await env.DB.prepare('SELECT id, created_at, puzzle, n, mode, model, score, total, wrong, skipped, answers FROM sb_ladder_runs WHERE id = ?').bind(id).first();
  if (!row) return err('Not found.', 404);
  const k = await ladderKey(row.puzzle, env);
  if (!k) return err('That puzzle is no longer in our pool.', 404);
  const g = gradeLadder(k.key, k.choices, JSON.parse(row.answers || '{}'));
  const { answers, ...pub } = row;
  return json({ ok: true, run: { ...pub, rows: g.rows } });
}

// ---- Share links: /s/:id (reading test) and /s/L:id (Ladder) ----
// Crawlers read the preview tags; people are sent straight on to the result.
const hx = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const twice = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
async function sharePage(code, url, env) {
  const origin = url.origin;
  let title, desc, img, to;
  if (code.startsWith('L')) {
    const r = await env.DB.prepare('SELECT id, puzzle, mode, model, score, total, wrong FROM sb_ladder_runs WHERE id = ?').bind(code.slice(1)).first();
    if (!r) return null;
    const who = r.mode === 'human' ? 'Someone' : r.model;
    title = r.score === r.total ? `${who} found all ${r.total} hidden Sumerian words` : `${who} found ${r.score} of ${r.total} hidden Sumerian words`;
    if (r.wrong) title += `, with ${r.wrong} wrong`;
    desc = 'The Ladder at Unsolved Humanities: a logic puzzle built from real 4,000-year-old Sumerian tablets. Exactly one answer, checked by code. Try it yourself or give it to your AI.';
    img = `/og/ladder/${r.total}-${Math.min(r.score, r.total)}-${r.wrong ? 1 : 0}.png`;
    to = `/scribebench/ladder/?run=${r.id}`;
  } else {
    const r = await env.DB.prepare('SELECT id, form, model, score, total, bluffs FROM sb_runs WHERE id = ?').bind(code).first();
    if (!r) return null;
    const f = r.form === 'sux-b' ? 'b' : 'a';
    title = `${r.model} got ${r.score} of ${r.total} on real Sumerian tablets` + (r.bluffs ? `, and bluffed ${twice(r.bluffs)}` : ', with no bluffs');
    desc = (f === 'b' ? 'ScribeBench hard form, cuneiform signs only. ' : 'ScribeBench, ') + 'a reading test on real 4,000-year-old Sumerian records at Unsolved Humanities. Test your own AI in a few minutes.';
    img = `/og/sb/${f}-${Math.max(0, Math.min(12, r.score))}-${Math.min(3, r.bluffs)}.png`;
    to = `/scribebench/?run=${r.id}`;
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${hx(title)} | Unsolved Humanities</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${hx(desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Unsolved Humanities">
<meta property="og:title" content="${hx(title)}"><meta property="og:description" content="${hx(desc)}">
<meta property="og:url" content="${origin}/s/${hx(code)}">
<meta property="og:image" content="${origin}${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${hx(title)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${hx(title)}"><meta name="twitter:description" content="${hx(desc)}"><meta name="twitter:image" content="${origin}${img}">
<meta http-equiv="refresh" content="0; url=${to}">
</head><body><p><a href="${to}">See the result</a></p><script>location.replace(${JSON.stringify(to)})</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

export default {
  async fetch(request, env) {
    const su = new URL(request.url);
    const sm = su.pathname.match(/^\/s\/(L?\d{1,9})\/?$/);
    if (sm && request.method === 'GET') {
      try { const r = await sharePage(sm[1], su, env); if (r) return r; } catch (e) { /* fall through */ }
      return Response.redirect(su.origin + '/scribebench/', 302);
    }
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      const path = url.pathname.replace(/\/+$/, '');
      if (path === '/api/submit' && request.method === 'POST') return await submit(request, env);
      if (path === '/api/submissions' && request.method === 'GET') return await list(url, env, await reviewerFor(request, env));
      const one = path.match(/^\/api\/submissions\/(\d+)$/);
      if (one && request.method === 'GET') {
        const row = await env.DB.prepare(`SELECT ${PUBLIC_COLS} FROM submissions WHERE id = ? AND status != 'hidden'`).bind(one[1]).first();
        return row ? json({ ok: true, submission: row }) : err('Not found.', 404);
      }
      if (path === '/api/scribebench/grade' && request.method === 'POST') return await sbGrade(request, env);
      if (path === '/api/scribebench/ladder/grade' && request.method === 'POST') return await ladderGrade(request, env);
      const lr = path.match(/^\/api\/scribebench\/ladder\/run\/(\d+)$/);
      if (lr && request.method === 'GET') return await ladderRun(lr[1], env);
      const sbr = path.match(/^\/api\/scribebench\/run\/(\d+)$/);
      if (sbr && request.method === 'GET') return await sbRun(sbr[1], env);
      if (path === '/api/review' && request.method === 'POST') return await review(request, env);
      const hm = path.match(/^\/api\/submissions\/(\d+)\/history$/);
      if (hm && request.method === 'GET') return await history(parseInt(hm[1], 10), env);
      if (path === '/api/whoami' && request.method === 'GET') {
        const who = await reviewerFor(request, env);
        return who ? json({ ok: true, reviewer: who }) : err('That reviewer key is not recognised.', 403);
      }
      return err('No such endpoint.', 404);
    } catch (e) {
      return err('Something went wrong on our side. Your text is still on your screen; try again in a minute.', 500);
    }
  },
  // Daily: drop hashed IP addresses older than 90 days. They exist only for hourly rate limits (see /privacy/).
  async scheduled(event, env, ctx) {
    ctx.waitUntil(purgeIpHashes(env));
  },
};

export async function purgeIpHashes(env) {
  const cutoff = "strftime('%Y-%m-%dT%H:%M:%SZ','now','-90 days')";
  for (const t of ['submissions', 'sb_runs', 'sb_ladder_runs']) {
    await env.DB.prepare(`UPDATE ${t} SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < ${cutoff}`).run();
  }
}
