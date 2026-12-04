"""Second reader, shared by every queue: a different AI checks an existing draft.

A pack supplies an Adapter that says what an item is, where its draft English
lives, what source text disputes must quote, and what the reviewer reads blind.
The rules are the same everywhere:

- the reviewer must be a different model from the first reader;
- blind readings are written and sealed (SHA-256 in sealed.json) before the
  draft is shown; the scorer refuses a review whose blind file changed;
- every drafted item gets a verdict: agree, minor, dispute or cannot-tell;
- every point quotes the draft's English and the source word for word;
- substantive kinds of error (who did what, names, numbers, dates, negation)
  make an item a dispute. If a reviewer marks one "minor", the scorer keeps
  their verdict as given_verdict and records the item as a dispute.

Standard library only.
"""
import datetime, hashlib, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import runcheck as rc  # noqa: E402

VERDICTS = ('agree', 'minor', 'dispute', 'cannot-tell')
KINDS = ('name', 'number', 'date', 'negation', 'who-did-what', 'omission', 'addition', 'sense', 'transcription')
SUBSTANTIVE = {'name', 'number', 'date', 'negation', 'who-did-what'}
COMPUTED = ('batch', 'review', 'reviews_model', 'label', 'pages', 'items', 'agree', 'minor', 'dispute', 'cannot-tell',
            'disputes', 'by_kind', 'rows')
LABEL = "A second AI's check of an AI draft. Not a specialist review."


class Adapter:
    """Override per pack."""
    pack_dir = ''          # absolute path of the pack
    answers = ''           # answers file in a results run, e.g. 'pages.jsonl'
    key = 'id'             # id field in that file and in reviews
    source_name = 'source' # what reviewers must quote, in plain words

    def items(self, bid):          # ordered item ids in the batch
        raise NotImplementedError

    def english(self, row):        # the draft English of one answer row
        raise NotImplementedError

    def drafted(self, row):        # does this row carry a draft to check?
        return bool(self.english(row).strip())

    def source(self, bid):         # {id: text that "source" quotes must come from}
        raise NotImplementedError

    def passages(self, bid):       # {id: [{'id': 'P1', 'text': ...}, ...]} read blind
        raise NotImplementedError

    def reference(self, bid):      # {id: text} shown only after sealing, e.g. a scholar's translation
        return {}


def canon_model(m):
    m = re.sub(r'\(.*?\)', ' ', str(m or '').lower())
    for w in ('openai', 'anthropic', 'google', 'chatgpt', 'codex', 'model', 'the'):
        m = re.sub(rf'\b{w}\b', ' ', m)
    return re.sub(r'[^a-z0-9]', '', m)


def same_model(a, b):
    if a.get('model_id') and b.get('model_id'):
        return canon_model(a['model_id']) == canon_model(b['model_id'])
    x, y = canon_model(a.get('model')), canon_model(b.get('model'))
    return bool(x) and bool(y) and (x == y or x in y or y in x)


def score_review(d, bid, ad):
    try:
        meta = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    except (OSError, ValueError) as e:
        raise rc.RunError(f'{d}: run.json is missing or not valid JSON ({e})')
    target = meta.get('reviews')
    if not target:
        raise rc.RunError(f'{d}: run.json needs "reviews": the results folder name of the run being checked')
    tdir = os.path.join(ad.pack_dir, 'results', bid, target)
    if not os.path.isdir(tdir):
        raise rc.RunError(f'{d}: no run {target} in results/{bid}')
    m = {k: v for k, v in meta.items() if k != 'reviews'}
    clash = sorted(set(m) & set(COMPUTED))
    if clash:
        raise rc.RunError(f'{d}: run.json may not set {clash}')
    unknown = sorted(set(m) - rc.META)
    if unknown:
        raise rc.RunError(f'{d}: run.json has keys we do not accept: {unknown}')
    for k in rc.REQUIRED:
        if not str(m.get(k) or '').strip():
            raise rc.RunError(f'{d}: run.json needs "{k}"')
    tmeta = json.load(open(os.path.join(tdir, 'run.json'), encoding='utf-8'))
    if same_model(m, tmeta):
        raise rc.RunError(f'{d}: the second reader must be a different model from the first ({tmeta.get("model")})')
    want = ad.items(bid)
    draft = rc.load_rows(tdir, ad.answers, ad.key, set(want))
    todo = [i for i in want if i in draft and ad.drafted(draft[i])]
    src = ad.source(bid)
    sealed = os.path.join(d, 'sealed.json')
    if not os.path.exists(sealed):
        raise rc.RunError(f'{d}: no sealed.json. Run the seal command before reading the draft')
    sha = hashlib.sha256(open(os.path.join(d, 'blind.jsonl'), 'rb').read()).hexdigest()
    if json.load(open(sealed, encoding='utf-8')).get('blind_sha256') != sha:
        raise rc.RunError(f'{d}: blind.jsonl changed after it was sealed')
    expect = ad.passages(bid)
    blind = rc.load_rows(d, 'blind.jsonl', ad.key, set(want))
    for i in todo:
        got = (blind.get(i) or {}).get('passages') or {}
        for x in expect.get(i, []):
            if not str(got.get(x['id']) or '').strip():
                raise rc.RunError(f'{d}: blind.jsonl {i} is missing passage {x["id"]}')
    ver = rc.load_rows(d, 'verdicts.jsonl', ad.key, set(todo))
    missing = [i for i in todo if i not in ver]
    if missing:
        raise rc.RunError(f'{d}: no verdict for {missing[:5]}')
    counts = {v: 0 for v in VERDICTS}
    by_kind = {k: 0 for k in KINDS}
    rows, total = [], 0
    for i in todo:
        v = ver[i]
        vd = v.get('verdict')
        if vd not in VERDICTS:
            raise rc.RunError(f'{d}: {i} verdict must be one of {VERDICTS}')
        ds = v.get('disputes') or []
        if vd in ('minor', 'dispute') and not ds:
            raise rc.RunError(f'{d}: {i} is "{vd}" but lists no points')
        if vd == 'agree' and ds:
            raise rc.RunError(f'{d}: {i} is "agree" but lists points; use "minor"')
        out = []
        for n, x in enumerate(ds, 1):
            k = x.get('kind')
            if k not in KINDS:
                raise rc.RunError(f'{d}: {i} point {n}: kind must be one of {KINDS}')
            if not rc.norm(x.get('draft')) or rc.norm(x.get('draft')).strip('"\'. ') not in rc.norm(ad.english(draft[i])):
                raise rc.RunError(f'{d}: {i} point {n}: "draft" must quote the draft\'s English word for word')
            q = rc.norm(x.get('source', x.get('dutch'))).replace(' / ', ' ').strip('"\'. ')
            if not q or q not in rc.norm(src.get(i, '')):
                raise rc.RunError(f'{d}: {i} point {n}: "source" must quote the {ad.source_name} word for word')
            if not str(x.get('proposed') or '').strip():
                raise rc.RunError(f'{d}: {i} point {n}: say what you would write instead')
            by_kind[k] += 1
            out.append({'kind': k, 'draft': x.get('draft'), 'proposed': x.get('proposed'), 'source': x.get('source', x.get('dutch')),
                        'why': x.get('why'), 'checked_image': bool(x.get('checked_image'))})
        eff = 'dispute' if vd == 'minor' and any(x['kind'] in SUBSTANTIVE for x in out) else vd
        counts[eff] += 1
        total += len(out)
        row = {ad.key: i, 'verdict': eff, 'summary': str(v.get('summary') or ''), 'disputes': out}
        if eff != vd:
            row['given_verdict'] = vd
        rows.append(row)
    return {**m, 'batch': bid, 'review': os.path.basename(d), 'reviews': target, 'reviews_model': tmeta.get('model'),
            'label': LABEL, 'items': len(todo), **counts, 'disputes': total, 'by_kind': by_kind, 'rows': rows}


def walk_reviews(ad, check):
    root = os.path.join(ad.pack_dir, 'reviews')
    bad = 0
    if not os.path.isdir(root):
        return 0
    for bid in sorted(os.listdir(root)):
        bdir = os.path.join(root, bid)
        if not os.path.isdir(bdir):
            continue
        for name in sorted(os.listdir(bdir)):
            d = os.path.join(bdir, name)
            if not os.path.isdir(d):
                continue
            try:
                s = score_review(d, bid, ad)
            except rc.RunError as e:
                print(e); bad += 1; continue
            out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
            path = os.path.join(d, 'score.json')
            if check:
                if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                    print(f'reviews/{bid}/{name}: score.json is missing or out of date. Run score.py and commit.'); bad += 1
            else:
                open(path, 'w', encoding='utf-8').write(out)
                print(f"reviews/{bid}/{name}: second reader {s['model']} on {s['reviews_model']}: {s['agree']} agree, "
                      f"{s['minor']} minor, {s['dispute']} dispute, {s['cannot-tell']} can't tell; {s['disputes']} points raised.")
    return bad


def cli(ad, argv):
    """passages <batch> | seal <reviews/batch/folder>"""
    if len(argv) == 3 and argv[1] == 'passages':
        for i, ps in ad.passages(argv[2]).items():
            print(f'## {i}')
            if not ps:
                print('   Nothing to read blind here. Leave it out of blind.jsonl.\n')
                continue
            for x in ps:
                print(f"   {x['id']}: {x['text']}")
            print()
        return
    if len(argv) == 3 and argv[1] == 'seal':
        folder = os.path.abspath(argv[2])
        run = json.load(open(os.path.join(folder, 'run.json'), encoding='utf-8'))
        bid = os.path.basename(os.path.dirname(folder))
        target = os.path.join(ad.pack_dir, 'results', bid, run['reviews'], ad.answers)
        blind = os.path.join(folder, 'blind.jsonl')
        if not os.path.exists(blind):
            sys.exit('Write blind.jsonl first.')
        if os.path.exists(os.path.join(folder, 'sealed.json')):
            sys.exit('Already sealed. Do not change blind.jsonl now.')
        sha = hashlib.sha256(open(blind, 'rb').read()).hexdigest()
        json.dump({'blind_sha256': sha, 'sealed_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')},
                  open(os.path.join(folder, 'sealed.json'), 'w'), indent=1)
        print(f'Sealed blind.jsonl ({sha[:12]}). Here is the draft you are checking:\n')
        ref = ad.reference(bid)
        for line in open(target, encoding='utf-8'):
            if line.strip():
                r = json.loads(line)
                print(f'## {r.get(ad.key)}')
                print((ad.english(r) or '(no English)').strip())
                if ref.get(r.get(ad.key)):
                    print(f'   Reference: {ref[r.get(ad.key)]}')
                print()
        return
    sys.exit(cli.__doc__)
