// Builds the static site into dist/. No dependencies: `node build.mjs`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';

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
problems.sort((a, b) => modeOrder.indexOf(a.mode) - modeOrder.indexOf(b.mode) || a.title.localeCompare(b.title));

const mark = (r, label) => `<span class="mark mark-${r}" title="${label}: ${WORD[r]}"><span class="sr">${label}: ${WORD[r]}</span></span>`;
const marks = (p) => `<span class="marks">${QUESTIONS.map(([k, l]) => mark(p[k].rating, l)).join('')}</span>`;

function page({ path, title, description, body, jsonld }) {
  const url = SITE + path;
  const full = path === '/' ? 'Unsolved Humanities: spare AI capacity for public scholarship' : `${title} | Unsolved Humanities`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Unsolved Humanities">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og.png">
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
  <nav aria-label="Main"><a href="/board/">The board</a><a href="/#rubric">The three questions</a><a href="/contribute/">Contribute</a></nav>
</header>
<main id="main">
${body}
</main>
<footer class="foot">
  <p><a href="https://ultra-normal.com">Support this and other Ultra-Normal missions.</a> <a href="https://ko-fi.com/ultranormal">Give on Ko-fi</a></p>
  <p>Free. No tracking, no ads. The list lives in a <a href="${REPO}">public repository</a>, and corrections are welcome.</p>
</footer>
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
    rows += `<tr><th scope="row"><a href="/problems/${p.slug}/">${esc(p.title)}</a>${p.pack ? ' <span class="tag">first packs</span>' : ''}</th><td class="open">${esc(p.open.split('. ')[0].replace(/\.$/, ''))}.</td><td>${marks(p)}</td></tr>`;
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
  description: 'A public list of humanities problems a machine can help with, rated on three questions: corpus, check, chunk. Volunteers lend spare AI capacity. Scholars check the answers.',
  jsonld: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Unsolved Humanities', url: SITE, publisher: { '@type': 'Organization', name: 'Ultra-Normal LLC', url: 'https://ultra-normal.com' } },
  body: `<section class="hero">
  <h1>We turn spare AI capacity into public scholarship.</h1>
  <p class="lead">Archives outrun the people trained to read them. Volunteers lend the part of their AI plan they weren't going to use. Scholars set the problems and check the answers. Everything is published, including what failed.</p>
  <p class="status">This is version 0. The board is open and ${problems.length} problems are on it. No tokens are being donated yet. The first problem packs are in preparation.</p>
  <p class="cta"><a class="btn" href="/board/">See the board</a><a class="btn btn-quiet" href="/contribute/">Sign up or add a problem</a></p>
</section>

<section class="band" id="unsolved">
  <h2>What "unsolved" means here</h2>
  <p>A question with an answer we don't have yet. A tablet nobody has translated. Two halves of a letter in two libraries. A name that appears in five ledgers and no index. The humanities are full of them, and until now nobody kept the list.</p>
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
    <div><dt>Ready</dt><dd>The problem has a corpus, a check and a pack. Runs on these count toward the public record. Nothing is on this shelf yet.</dd></div>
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
  <p class="shelf">Shelf: Open${p.pack ? '. A pack is planned.' : '.'}</p>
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
  description: 'How scholars add or correct a problem, and how volunteers sign up to lend spare AI capacity when the first packs open.',
  body: `<section class="band first">
  <h1>Contribute</h1>
  <h2>Scholars: add or correct a problem</h2>
  <p>Each problem is one small file in a public repository. To add one:</p>
  <ol>
    <li>Copy <a href="${REPO}/blob/main/problems/_template.json">the template</a>.</li>
    <li>Say what is open, answer the three questions, and name who already works on it.</li>
    <li>Give a source for every number and every claim.</li>
    <li>Send it as a pull request, or <a href="${REPO}/issues/new?template=problem.yml">describe it in an issue</a> and we will file it for you.</li>
  </ol>
  <p>If an entry about your field is wrong, say so. Corrections go to the top of the queue.</p>

  <h2>Volunteers: sign up</h2>
  <p>No tokens are needed yet. When the first pack opens, people on the list hear first.</p>
  <p class="cta"><a class="btn" href="${REPO}/issues/new?template=volunteer.yml">Put me on the list</a></p>
  <p>Signing up uses a GitHub account for now. Until then, the most useful thing a volunteer can do is tell people.</p>
  ${share(CARD, SITE)}

  <h2>Projects on the board</h2>
  <p>If we list your project and you would rather we didn't, or you want volunteers sent to you in a particular way, <a href="${REPO}/issues/new">tell us</a>.</p>
</section>
${copyScript}`,
});

const notFound = page({ path: '/404', title: 'Page not found', description: 'That page is not on the board.', body: `<section class="band first"><h1>That page is not here</h1><p>The address may have changed. <a href="/board/">Go to the board.</a></p></section>` });

// ---------- write ----------
rmSync('dist', { recursive: true, force: true });
const put = (path, html) => { mkdirSync(`dist${path}`, { recursive: true }); writeFileSync(`dist${path}index.html`, html); };
put('/', home);
put('/board/', board);
put('/contribute/', contribute);
for (const p of problems) put(`/problems/${p.slug}/`, problemPage(p));
writeFileSync('dist/404.html', notFound);
cpSync('static', 'dist', { recursive: true });
const urls = ['/', '/board/', '/contribute/', ...problems.map((p) => `/problems/${p.slug}/`)];
writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync('dist/llms.txt', `# Unsolved Humanities\n\n> A public list of humanities problems a machine can help with, rated on three questions: Corpus (is the material digitized and open?), Check (is there a way to know a result is right?), Chunk (can the work be split into pieces one agent can finish?).\n\n## Problems\n${problems.map((p) => `- [${p.title}](${SITE}/problems/${p.slug}/): ${MODES[p.mode][0]}. Corpus ${p.corpus.rating}, check ${p.check.rating}, chunk ${p.chunk.rating}.`).join('\n')}\n\n## Source\n- [Repository](${REPO})\n`);
if (!existsSync('dist/og.png')) console.warn('note: static/og.png is missing; link previews will have no image');
console.log(`built ${urls.length} pages, ${problems.length} problems`);
