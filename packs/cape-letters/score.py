"""Check every run in results/<batch>/<run>/ and summarize it.

    python3 -I score.py            check all runs, write results/<batch>/<run>/score.json
    python3 -I score.py --check    fail if any committed score.json is stale or a run is malformed

There is no answer key: we have no reference English for these pages. The check
makes sure every page in the batch has an entry in the right shape, and counts
what the run recorded. Whether the English is right is for a reader of
17th-century Dutch to judge. Standard library only.
"""
import json, os, sys
PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
sys.path.insert(0, os.path.join(PACK, '..', '_shared'))
import capequeue as q  # noqa: E402
import runcheck as rc  # noqa: E402
VOLS = {}

LABEL = 'Unverified. Not yet reviewed by a reader of 17th-century Dutch.'
STATUS = {'read', 'blank', 'unreadable', 'repeat'}


COMPUTED = ('batch', 'run', 'label', 'highlights', 'pages', 'read', 'blank', 'unreadable', 'repeat', 'missing',
            'english_words', 'people', 'places', 'corrections', 'rows')


def repeat_targets(d, got, vol_scans):
    """A repeat must point at a real scan in the same volume, not at itself, and repeats may not form a loop."""
    nxt = {}
    for s, r in got.items():
        if r.get('status') != 'repeat':
            continue
        t = r.get('repeat_of')
        if not t:
            raise rc.RunError(f'{d}: {s} is marked repeat but has no repeat_of')
        if t == s:
            raise rc.RunError(f'{d}: {s} is marked as a repeat of itself')
        if t not in vol_scans:
            raise rc.RunError(f'{d}: {s} repeats {t}, which is not a scan in this volume')
        nxt[s] = t
    for s in nxt:
        seen, cur = {s}, nxt[s]
        while cur in nxt:
            if cur in seen:
                raise rc.RunError(f'{d}: repeats form a loop through {s}')
            seen.add(cur); cur = nxt[cur]


def score_run(d, bid):
    run = rc.run_meta(d, COMPUTED)
    batch = q.pages(bid)
    want = [p['scan'] for p in batch]
    got = rc.load_rows(d, 'pages.jsonl', 'scan', set(want))
    missing = rc.require_coverage(d, run, got, want)
    vol = batch[0]['vol'] if batch else ''
    vol_scans = VOLS.setdefault(vol, {p['scan'] for p in q.pages() if p['vol'] == vol})
    repeat_targets(d, got, vol_scans)
    rows, counts = [], {'read': 0, 'blank': 0, 'unreadable': 0, 'repeat': 0, 'missing': len(missing)}
    people = places = corrections = words = 0
    for s in want:
        r = got.get(s)
        if not r:
            continue
        st = r.get('status')
        if st not in STATUS:
            raise rc.RunError(f'{d}: {s} status must be one of {sorted(STATUS)}')
        eng = (r.get('english') or '').strip()
        if st == 'read' and not eng:
            raise rc.RunError(f'{d}: {s} is marked read but has no english')
        if st in ('blank', 'repeat') and eng:
            raise rc.RunError(f'{d}: {s} is marked {st} but has english; mark it read, or move the text to notes')
        if st != 'repeat' and r.get('repeat_of'):
            raise rc.RunError(f'{d}: {s} has repeat_of but is marked {st}')
        counts[st] += 1
        people += len(r.get('people') or [])
        places += len(r.get('places') or [])
        corrections += len(r.get('corrections') or [])
        words += len(eng.split())
        rows.append({k: r.get(k) for k in ('scan', 'status', 'summary', 'english', 'people', 'places', 'dates', 'ships', 'corrections', 'notes', 'repeat_of')})
    hl = rc.highlights(d, 'scan', set(want), lambda k: (got.get(k) or {}).get('english', ''))
    return {**run, 'batch': bid, 'run': os.path.basename(d), 'label': LABEL, 'highlights': hl, 'pages': len(want), **counts,
            'english_words': words, 'people': people, 'places': places, 'corrections': corrections, 'rows': rows}


# ---------- Second reader: reviews/<batch>/<folder>/ ----------
VERDICTS = ('agree', 'minor', 'dispute', 'cannot-tell')
KINDS = ('name', 'number', 'date', 'negation', 'who-did-what', 'omission', 'addition', 'sense', 'transcription')
R_COMPUTED = ('batch', 'review', 'reviews_model', 'label', 'pages', 'agree', 'minor', 'dispute', 'cannot-tell', 'disputes', 'by_kind', 'rows')
R_LABEL = 'A second AI\'s check of an AI draft. Not a specialist review.'


def canon_model(m):
    import re as _re
    m = _re.sub(r'\(.*?\)', ' ', str(m or '').lower())
    for w in ('openai', 'anthropic', 'google', 'chatgpt', 'codex', 'model', 'the'):
        m = _re.sub(rf'\b{w}\b', ' ', m)
    return _re.sub(r'[^a-z0-9]', '', m)


def same_model(a, b):
    if a.get('model_id') and b.get('model_id'):
        return canon_model(a['model_id']) == canon_model(b['model_id'])
    x, y = canon_model(a.get('model')), canon_model(b.get('model'))
    return bool(x) and bool(y) and (x == y or x in y or y in x)


def score_review(d, bid):
    import hashlib, ast
    meta = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    target = meta.get('reviews')
    if not target:
        raise rc.RunError(f'{d}: run.json needs "reviews": the results folder name of the run being checked')
    tdir = os.path.join(PACK, 'results', bid, target)
    if not os.path.isdir(tdir):
        raise rc.RunError(f'{d}: no run {target} in results/{bid}')
    extra = {k: v for k, v in meta.items() if k != 'reviews'}
    tmp = dict(extra)
    clash = sorted(set(tmp) & set(R_COMPUTED))
    if clash:
        raise rc.RunError(f'{d}: run.json may not set {clash}')
    unknown = sorted(set(tmp) - rc.META)
    if unknown:
        raise rc.RunError(f'{d}: run.json has keys we do not accept: {unknown}')
    for k in rc.REQUIRED:
        if not str(tmp.get(k) or '').strip():
            raise rc.RunError(f'{d}: run.json needs "{k}"')
    tmeta = json.load(open(os.path.join(tdir, 'run.json'), encoding='utf-8'))
    if same_model(tmp, tmeta):
        raise rc.RunError(f'{d}: the second reader must be a different model from the first ({tmeta.get("model")})')
    batch = q.pages(bid)
    want = [p['scan'] for p in batch]
    draft = rc.load_rows(tdir, 'pages.jsonl', 'scan', set(want))
    readp = [s for s in want if (draft.get(s) or {}).get('status') == 'read']
    htr = {}
    for p in batch:
        rows = ast.literal_eval(p['lines']) if isinstance(p['lines'], str) else p['lines']
        htr[p['scan']] = ' '.join(str(r[1]) for r in rows if isinstance(r, (list, tuple)) and len(r) > 1)
    sealed = os.path.join(d, 'sealed.json')
    if not os.path.exists(sealed):
        raise rc.RunError(f'{d}: no sealed.json. Run tools/second_reader.py seal before reading the draft')
    sha = hashlib.sha256(open(os.path.join(d, 'blind.jsonl'), 'rb').read()).hexdigest()
    if json.load(open(sealed, encoding='utf-8')).get('blind_sha256') != sha:
        raise rc.RunError(f'{d}: blind.jsonl changed after it was sealed')
    sys.path.insert(0, os.path.join(PACK, 'tools'))
    import second_reader as sr
    expect = sr.batch_passages(bid)
    blind = rc.load_rows(d, 'blind.jsonl', 'scan', set(want))
    for s in readp:
        if expect.get(s) and s not in blind:
            raise rc.RunError(f'{d}: blind.jsonl has no blind reading for {s}')
        got = (blind.get(s) or {}).get('passages') or {}
        for x in expect.get(s, []):
            if not str(got.get(x['id']) or '').strip():
                raise rc.RunError(f'{d}: blind.jsonl {s} is missing passage {x["id"]}')
    ver = rc.load_rows(d, 'verdicts.jsonl', 'scan', set(readp))
    missing = [s for s in readp if s not in ver]
    if missing:
        raise rc.RunError(f'{d}: no verdict for {missing[:5]}')
    counts = {v: 0 for v in VERDICTS}
    by_kind = {k: 0 for k in KINDS}
    rows, total = [], 0
    for s in readp:
        v = ver[s]
        vd = v.get('verdict')
        if vd not in VERDICTS:
            raise rc.RunError(f'{d}: {s} verdict must be one of {VERDICTS}')
        ds = v.get('disputes') or []
        if vd in ('minor', 'dispute') and not ds:
            raise rc.RunError(f'{d}: {s} is "{vd}" but lists no disputes')
        if vd == 'agree' and ds:
            raise rc.RunError(f'{d}: {s} is "agree" but lists disputes; use "minor"')
        out = []
        for i, x in enumerate(ds, 1):
            k = x.get('kind')
            if k not in KINDS:
                raise rc.RunError(f'{d}: {s} dispute {i}: kind must be one of {KINDS}')
            if not rc.norm(x.get('draft')) or rc.norm(x.get('draft')).strip('"\'. ') not in rc.norm(draft[s].get('english')):
                raise rc.RunError(f'{d}: {s} dispute {i}: "draft" must quote the draft\'s English word for word')
            dutch = rc.norm(x.get('dutch')).replace(' / ', ' ').strip('"\'. ')
            if not dutch or dutch not in rc.norm(htr[s]):
                raise rc.RunError(f'{d}: {s} dispute {i}: "dutch" must quote the machine transcription word for word')
            if not str(x.get('proposed') or '').strip():
                raise rc.RunError(f'{d}: {s} dispute {i}: say what you would write instead')
            by_kind[k] += 1
            out.append({f: x.get(f) for f in ('kind', 'draft', 'proposed', 'dutch', 'why')} | {'checked_image': bool(x.get('checked_image'))})
        counts[vd] += 1
        total += len(out)
        rows.append({'scan': s, 'verdict': vd, 'summary': str(v.get('summary') or ''), 'disputes': out})
    return {**tmp, 'batch': bid, 'review': os.path.basename(d), 'reviews': target, 'reviews_model': tmeta.get('model'),
            'label': R_LABEL, 'pages': len(readp), **counts, 'disputes': total, 'by_kind': by_kind, 'rows': rows}


def walk_reviews(check):
    root = os.path.join(PACK, 'reviews')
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
                s = score_review(d, bid)
            except rc.RunError as e:
                print(e); bad += 1; continue
            out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
            path = os.path.join(d, 'score.json')
            if check:
                if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                    print(f'reviews/{bid}/{name}: score.json is missing or out of date. Run score.py and commit.'); bad += 1
            else:
                open(path, 'w', encoding='utf-8').write(out)
                print(f"reviews/{bid}/{name}: second reader {s['model']} on {s['reviews_model']}: {s['agree']} agree, {s['minor']} minor, {s['dispute']} dispute, {s['cannot-tell']} can't tell; {s['disputes']} points raised.")
    return bad


def main():
    check = '--check' in sys.argv
    root = os.path.join(PACK, 'results')
    ids = {b['id'] for b in q.batches()}
    bad = 0
    for bid in sorted(os.listdir(root)):
        bdir = os.path.join(root, bid)
        if not os.path.isdir(bdir):
            continue
        if bid not in ids:
            print(f'results/{bid}: no such batch'); bad += 1; continue
        for name in sorted(os.listdir(bdir)):
            d = os.path.join(bdir, name)
            if not os.path.isdir(d):
                continue
            try:
                s = score_run(d, bid)
            except rc.RunError as e:
                print(e); bad += 1; continue
            out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
            path = os.path.join(d, 'score.json')
            if check:
                if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                    print(f'{bid}/{name}: score.json is missing or out of date. Run score.py and commit.'); bad += 1
            else:
                open(path, 'w', encoding='utf-8').write(out)
                print(f"{bid}/{name}: {s['read']} of {s['pages']} pages read into English, {s['people']} people, {s['places']} places, {s['corrections']} transcription corrections.")
    bad += walk_reviews(check)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
