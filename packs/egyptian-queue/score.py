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
import egyptq as q  # noqa: E402

LABEL = 'Unverified. English compared by an AI with the Egyptologists\' German translation; not yet reviewed by an Egyptologist.'
GRADES = ('same', 'close', 'different')


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]


def highlights(d, valid):
    p = os.path.join(d, 'highlights.json')
    if not os.path.exists(p):
        return []
    out = []
    for x in json.load(open(p, encoding='utf-8'))[:3]:
        if x.get('id') not in valid:
            raise ValueError(f'{d}: highlight for unknown sentence {x.get("id")}')
        out.append({k: str(x.get(k, '')) for k in ('id', 'what', 'why', 'quote')})
    return out


def score_run(d, bid):
    run = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    for k in ('model', 'agent', 'operator', 'date'):
        if not run.get(k):
            raise ValueError(f'{d}: run.json needs "{k}"')
    sents = {s['id']: s for s in q.sentences(bid)}
    eng = {r['id']: r for r in load(os.path.join(d, 'english.jsonl'))}
    if set(eng) - set(sents):
        raise ValueError(f'{d}: unknown sentence ids {sorted(set(eng) - set(sents))[:3]}')
    blind = json.load(open(os.path.join(d, 'blind.json'), encoding='utf-8'))
    sha = hashlib.sha256(open(os.path.join(d, 'english.jsonl'), 'rb').read()).hexdigest()
    if blind.get('english_sha256') != sha:
        raise ValueError(f'{d}: english.jsonl changed after the reference was revealed')
    jp = os.path.join(d, 'judgments.jsonl')
    jud = {r['id']: r for r in load(jp)} if os.path.exists(jp) else {}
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
    return {'batch': bid, 'run': os.path.basename(d), 'label': LABEL, **run, 'highlights': highlights(d, set(sents)),
            'sentences': len(sents), 'drafts': sum(1 for r in rows if r['english']), 'judged': judged, **counts,
            'agree_rate': round((counts['same'] + counts['close']) / judged, 3) if judged else None, 'rows': rows}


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
            s = score_run(d, bid)
            out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
            path = os.path.join(d, 'score.json')
            if check:
                if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                    print(f'{bid}/{name}: score.json is missing or out of date. Run score.py and commit.'); bad += 1
            else:
                open(path, 'w', encoding='utf-8').write(out)
                print(f"{bid}/{name}: {s['drafts']}/{s['sentences']} English drafts; against the Egyptologists' German: {s['same']} same, {s['close']} close, {s['different']} different.")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
