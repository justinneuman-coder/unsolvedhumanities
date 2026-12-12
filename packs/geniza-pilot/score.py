"""Check the queue and every run in results/<batch>/<run>/, and summarize each run.

    python3 -I score.py            check everything, write score.json in each run
    python3 -I score.py --check    fail if the queue is malformed, a run is malformed or a committed score.json is stale

A run has english.jsonl (blind English), blind.json (its fingerprint, written by
tools/reveal.py before anything was opened) and judgments.jsonl (how each draft
compares with the catalogue description and, for calibration documents, with a
scholar's English). Standard library only.
"""
import hashlib, json, os, re, sys, unicodedata
from collections import Counter
PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
sys.path.insert(0, os.path.join(PACK, '..', '_shared'))
import genizaq as q  # noqa: E402
import runcheck as rc  # noqa: E402

LABEL = ('Unverified draft. English compared by an AI with the Princeton Geniza Project\'s catalogue description and, '
         'for calibration documents, with a scholar\'s English; not yet reviewed by anyone who reads Judaeo-Arabic.')
GRADES = ('same', 'close', 'different')
FITS = ('fits', 'partly', 'conflicts')
KINDS = ('name', 'number', 'date', 'negation', 'who-did-what', 'omission', 'addition', 'sense', 'transcription')
COMPUTED = ('batch', 'run', 'label', 'highlights', 'documents', 'drafts', 'missing', 'judged', 'calibration', 'description', 'difference_kinds', 'records', 'places', 'rows')
ROLES = ('writer', 'recipient', 'party', 'witness', 'official', 'scribe', 'mentioned')
TOPICS = ('trade', 'partnership', 'debt', 'tax', 'prison', 'court', 'marriage', 'divorce', 'inheritance', 'charity', 'poverty', 'illness', 'death',
          'travel', 'family', 'women', 'children', 'slavery', 'captives', 'government', 'conflict', 'books', 'education', 'food', 'textiles',
          'property', 'religion', 'greetings')
# Other names a draft may fairly use for a place in the catalogue. Kept short on purpose; add to it in the open.
ALIASES = {'fustat': ('fustat', 'fostat', 'oldcairo', 'misr'), 'cairo': ('cairo', 'qahira'), 'alexandria': ('alexandria', 'iskandar'),
           'jerusalem': ('jerusalem', 'quds'), 'damascus': ('damascus', 'dimashq'), 'egypt': ('egypt', 'misr'), 'yemen': ('yemen', 'yaman')}


def plain(s):
    """Lower-case letters and digits only, without diacritics or a leading al-: 'al-Fayyūm' and 'the Fayyum' both give 'fayyum'."""
    s = unicodedata.normalize('NFKD', str(s or '')).lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[ʿʾ'’‘`]", '', s)
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(al|el|the)[- ]', '', s))


def place_found(cat, mine):
    names = ALIASES.get(plain(cat), (plain(cat),))
    return any(n and len(n) >= 3 and (n in m or (len(m) >= 4 and m in n)) for n in names for m in mine)


def check_record(d, did, r, english):
    """A record is the draft boiled down to searchable fields. Every name and place in it must appear in the run's own English."""
    out = {}
    for f in ('people', 'places', 'dates', 'sums', 'goods', 'topics'):
        v = r.get(f, [])
        if not isinstance(v, list):
            raise rc.RunError(f'{d}: {did} records.jsonl "{f}" must be a list')
        out[f] = v
    eng = rc.norm(english)
    for p in out['people']:
        if not isinstance(p, dict) or not str(p.get('name') or '').strip() or p.get('role') not in ROLES:
            raise rc.RunError(f'{d}: {did} each person needs a "name" and a "role" from {ROLES}')
        if rc.norm(p['name']) not in eng:
            raise rc.RunError(f'{d}: {did} person {p["name"]!r} does not appear in your English. Write names in the record exactly as in the draft.')
    for p in out['places']:
        if not isinstance(p, str) or rc.norm(p) not in eng:
            raise rc.RunError(f'{d}: {did} place {p!r} does not appear in your English. Write places in the record exactly as in the draft.')
    for s in out['sums']:
        if not isinstance(s, dict) or not str(s.get('amount') or '').strip() or not str(s.get('unit') or '').strip():
            raise rc.RunError(f'{d}: {did} each sum needs an "amount" and a "unit"')
    for f in ('dates', 'goods'):
        if any(not isinstance(x, str) for x in out[f]):
            raise rc.RunError(f'{d}: {did} "{f}" must be a list of strings')
    bad = [t for t in out['topics'] if t not in TOPICS]
    if bad:
        raise rc.RunError(f'{d}: {did} topics {bad} are not in the list: {TOPICS}')
    out['people'] = [{'name': str(p['name']).strip(), 'role': p['role']} for p in out['people']]
    out['sums'] = [{k: str(s.get(k, '')).strip() for k in ('amount', 'unit', 'what')} for s in out['sums']]
    return out


def check_queue():
    index = json.load(open(os.path.join(PACK, 'queue', 'batches.json'), encoding='utf-8'))
    items, key = q.items(), q.key()
    ids = [i['id'] for i in items]
    if not ids or len(ids) != len(set(ids)) or index['item_count'] != len(ids):
        raise ValueError('queue: item ids must be unique and match the declared total')
    if [k['id'] for k in key] != ids:
        raise ValueError('queue: the key must list the same ids in the same order as the items')
    if len({i['pgpid'] for i in items}) != len(ids):
        raise ValueError('queue: a document appears twice')
    assigned = [i for b in index['batches'] for i in b['item_ids']]
    if Counter(assigned) != Counter(ids) or any(i.split('-')[0] != b['id'] for b in index['batches'] for i in b['item_ids']):
        raise ValueError('queue: every item must be in exactly one batch, the one its id names')
    for i in items:
        if any(not str(i.get(f) or '').strip() for f in ('text', 'edition', 'source_url', 'license', 'shelfmark')):
            raise ValueError(f"queue: {i['id']} is missing text or provenance")
    for k in key:
        if not isinstance(k.get('places'), list) or k['arm'] not in ('calibration', 'open') or not k['description'].strip() or (k['arm'] == 'calibration') != bool(k['english'].strip()):
            raise ValueError(f"queue: {k['id']} has a malformed key")
    return len(ids), len(index['batches']), sum(k['arm'] == 'calibration' for k in key)


def score_run(d, bid):
    run = rc.run_meta(d, COMPUTED)
    docs = {s['id']: s for s in q.items(bid)}
    key = {k['id']: k for k in q.key(bid)}
    eng = rc.load_rows(d, 'english.jsonl', 'id', set(docs))
    missing = rc.require_coverage(d, run, eng, list(docs))
    bp = os.path.join(d, 'blind.json')
    if not os.path.exists(bp):
        raise rc.RunError(f'{d}: blind.json is missing. Run tools/reveal.py after english.jsonl is finished.')
    sha = hashlib.sha256(open(os.path.join(d, 'english.jsonl'), 'rb').read()).hexdigest()
    blind = json.load(open(bp, encoding='utf-8'))
    if blind.get('english_sha256') != sha:
        raise rc.RunError(f'{d}: english.jsonl changed after the reference was revealed')
    rp, recs = os.path.join(d, 'records.jsonl'), None
    if blind.get('records_sha256') or os.path.exists(rp):
        if not os.path.exists(rp) or hashlib.sha256(open(rp, 'rb').read()).hexdigest() != blind.get('records_sha256'):
            raise rc.RunError(f'{d}: records.jsonl is missing, was never locked, or changed after the reference was revealed')
        recs = rc.load_rows(d, 'records.jsonl', 'id', set(docs))
        rc.require_coverage(d, run, recs, list(docs))
    pl_cat = pl_found = 0
    jud = rc.load_rows(d, 'judgments.jsonl', 'id', set(docs)) if os.path.exists(os.path.join(d, 'judgments.jsonl')) else {}
    cal, fit, kinds, rows = Counter(), Counter(), Counter(), []
    for did, s in docs.items():
        english = str((eng.get(did) or {}).get('english') or '').strip()
        j, arm = jud.get(did, {}), key[did]['arm']
        f, g, diffs = j.get('description_fit'), j.get('agreement'), j.get('differences', [])
        if j and not str(j.get('summary') or '').strip():
            raise rc.RunError(f'{d}: {did} needs "summary" in judgments.jsonl: one plain sentence on what the document says')
        if j and f not in FITS:
            raise rc.RunError(f'{d}: {did} description_fit must be one of {FITS}')
        if j and f != 'fits' and not str(j.get('note') or '').strip():
            raise rc.RunError(f'{d}: {did} is "{f}" against the description; say how in "note"')
        if j and arm == 'calibration' and g not in GRADES:
            raise rc.RunError(f'{d}: {did} has a scholar\'s English; agreement must be one of {GRADES}')
        if arm == 'open' and (g is not None or diffs):
            raise rc.RunError(f'{d}: {did} has no scholar\'s English to compare; leave out agreement and differences')
        if not isinstance(diffs, list) or (g == 'same' and diffs) or (g in ('close', 'different') and not diffs):
            raise rc.RunError(f'{d}: {did} "same" takes no differences; "close" and "different" need at least one')
        for x in diffs:
            if not isinstance(x, dict) or x.get('kind') not in KINDS:
                raise rc.RunError(f'{d}: {did} each difference needs a kind from {KINDS}')
            if not str(x.get('reference') or '').strip():
                raise rc.RunError(f'{d}: {did} each difference needs "reference": what the scholar\'s English says')
            mine = rc.norm(x.get('mine')).strip('"\'. ')
            if x['kind'] != 'omission' and (not mine or mine not in rc.norm(english)):
                raise rc.RunError(f'{d}: {did} a difference\'s "mine" must quote your own English word for word')
            kinds[x['kind']] += 1
        record = places = None
        if recs is not None and did in recs:
            record = check_record(d, did, recs[did], english)
            mine = [plain(p) for p in record['places']]
            places = {'catalogue': key[did]['places'], 'found': [c for c in key[did]['places'] if place_found(c, mine)]}
            places['missed'] = [c for c in places['catalogue'] if c not in places['found']]
            pl_cat += len(places['catalogue']); pl_found += len(places['found'])
        if f:
            fit[f] += 1
        if g:
            cal[g] += 1
        rows.append({'id': did, 'pgpid': s['pgpid'], 'shelfmark': s['shelfmark'], 'type': s['type'], 'source_url': s['source_url'], 'arm': arm,
                     'english': english, 'summary': str(j.get('summary') or '').strip(), 'description_fit': f, 'note': str(j.get('note') or ''), 'agreement': g,
                     'differences': [{k: str(x.get(k, '')) for k in ('kind', 'mine', 'reference', 'note')} for x in diffs],
                     'record': record, 'places': places})
    hl = rc.highlights(d, 'id', set(docs), lambda k: (eng.get(k) or {}).get('english', ''))
    if jud and not missing and len(jud) == len(docs) and not hl:
        raise rc.RunError(f'{d}: highlights.json is missing or empty. A finished run names one to five documents worth a closer look (AGENT.md, step 7).')
    n_cal = sum(k['arm'] == 'calibration' for k in key.values())
    return {**run, 'batch': bid, 'run': os.path.basename(d), 'label': LABEL, 'highlights': hl, 'documents': len(docs), 'missing': len(missing),
            'drafts': sum(1 for r in rows if r['english']), 'judged': len(jud),
            'calibration': {'documents': n_cal, **{g: cal[g] for g in GRADES}},
            'description': {f: fit[f] for f in FITS}, 'difference_kinds': {k: kinds[k] for k in KINDS if kinds[k]},
            'records': None if recs is None else len(recs), 'places': None if recs is None else {'catalogue': pl_cat, 'found': pl_found}, 'rows': rows}


def main():
    check = '--check' in sys.argv
    try:
        n, nb, nc = check_queue()
    except (OSError, ValueError, KeyError) as e:
        sys.exit(f'FAIL: {e}')
    print(f'PASS: {n} documents across {nb} batches; {nc} have a scholar\'s English held back for calibration.')
    root, ids, bad = os.path.join(PACK, 'results'), {b['id'] for b in q.batches()}, 0
    for bid in sorted(os.listdir(root)) if os.path.isdir(root) else []:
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
                c, f = s['calibration'], s['description']
                print(f"{bid}/{name}: {s['drafts']}/{s['documents']} English drafts; against a scholar's English ({c['documents']} documents): "
                      f"{c['same']} same, {c['close']} close, {c['different']} different; against the catalogue descriptions: "
                      f"{f['fits']} fit, {f['partly']} partly, {f['conflicts']} conflict."
                      + (f" Places in the catalogue found by the record: {s['places']['found']} of {s['places']['catalogue']}." if s['places'] else ' No records (run made under method 1).'))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
