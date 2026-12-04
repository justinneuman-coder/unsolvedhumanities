"""Check every run in results/<batch>/<run>/ and summarize it.

    python3 -I score.py            check all runs, write score.json in each
    python3 -I score.py --check    fail if any committed score.json is stale or a run is malformed

A run has english.jsonl (blind English), blind.json (its fingerprint, written by
tools/reveal.py before the reference was opened) and judgments.jsonl (how each
English sentence compares with the Egyptologists' German). Standard library only.
"""
import hashlib, json, os, sys
PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
sys.path.insert(0, os.path.join(PACK, '..', '_shared'))
import egyptq as q  # noqa: E402
import runcheck as rc  # noqa: E402

LABEL = 'Unverified. English compared by an AI with the Egyptologists\' German translation; not yet reviewed by an Egyptologist.'
GRADES = ('same', 'close', 'different')


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]


COMPUTED = ('batch', 'run', 'label', 'highlights', 'sentences', 'drafts', 'judged', 'same', 'close', 'different', 'agree_rate', 'rows', 'missing')


def score_run(d, bid):
    run = rc.run_meta(d, COMPUTED)
    sents = {s['id']: s for s in q.sentences(bid)}
    eng = rc.load_rows(d, 'english.jsonl', 'id', set(sents))
    missing = rc.require_coverage(d, run, eng, list(sents))
    blind = json.load(open(os.path.join(d, 'blind.json'), encoding='utf-8'))
    sha = hashlib.sha256(open(os.path.join(d, 'english.jsonl'), 'rb').read()).hexdigest()
    if blind.get('english_sha256') != sha:
        raise ValueError(f'{d}: english.jsonl changed after the reference was revealed')
    jp = os.path.join(d, 'judgments.jsonl')
    jud = rc.load_rows(d, 'judgments.jsonl', 'id', set(sents)) if os.path.exists(jp) else {}
    counts = {g: 0 for g in GRADES}
    rows = []
    for sid, s in sents.items():
        e = eng.get(sid, {})
        j = jud.get(sid, {})
        g = j.get('agreement')
        if g is not None and g not in GRADES:
            raise ValueError(f'{d}: {sid} agreement must be one of {GRADES}')
        if g:
            counts[g] += 1
        rows.append({'id': sid, 'phase': s['phase'], 'from': s['from'], 'to': s['to'], 'hieroglyphs': s['hieroglyphs'],
                     'transliteration': s['transliteration'], 'english': (e.get('english') or '').strip(),
                     'german': s['de'], 'agreement': g, 'note': j.get('note', '')})
    judged = sum(counts.values())
    hl = rc.highlights(d, 'id', set(sents), lambda k: (eng.get(k) or {}).get('english', ''))
    return {**run, 'batch': bid, 'run': os.path.basename(d), 'label': LABEL, 'highlights': hl,
            'sentences': len(sents), 'missing': len(missing), 'drafts': sum(1 for r in rows if r['english']), 'judged': judged, **counts,
            'agree_rate': round((counts['same'] + counts['close']) / judged, 3) if judged else None, 'rows': rows}


# ---------- Second reader: reviews/<batch>/<folder>/ (rules in packs/_shared/second.py) ----------
import second  # noqa: E402


class EgyptianAdapter(second.Adapter):
    pack_dir = PACK
    answers = 'english.jsonl'
    key = 'id'
    source_name = 'transliteration or the Egyptologists\' German'

    def items(self, bid):
        return [x['id'] for x in q.sentences(bid)]

    def english(self, row):
        return row.get('english') or ''

    def source(self, bid):
        return {x['id']: f"{x['transliteration']} {x['de']}" for x in q.sentences(bid)}

    def passages(self, bid):
        # Blind means without the German, as in the original task.
        return {x['id']: [{'id': 'P1', 'text': f"{x['hieroglyphs']} | {x['transliteration']} | {x['glossing']}"}] for x in q.sentences(bid)}

    def reference(self, bid):
        return {x['id']: f"Egyptologists' German: {x['de']}" for x in q.sentences(bid)}


ADAPTER = EgyptianAdapter()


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
                print(f"{bid}/{name}: {s['drafts']}/{s['sentences']} English drafts; against the Egyptologists' German: {s['same']} same, {s['close']} close, {s['different']} different.")
    bad += second.walk_reviews(ADAPTER, check)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
