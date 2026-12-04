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
import capequeue as q  # noqa: E402

LABEL = 'Unverified. Not yet reviewed by a reader of 17th-century Dutch.'
STATUS = {'read', 'blank', 'unreadable', 'repeat'}


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]



def highlights(d, valid):
    p = os.path.join(d, 'highlights.json')
    if not os.path.exists(p):
        return []
    h = json.load(open(p, encoding='utf-8'))
    if not isinstance(h, list):
        raise ValueError(f'{d}: highlights.json must be a list')
    out = []
    for x in h[:3]:
        if x.get('scan') not in valid:
            raise ValueError(f'{d}: highlight for unknown item {x.get("scan")}')
        out.append({k: str(x.get(k, '')) for k in ('scan', 'what', 'why', 'quote')})
    return out

def score_run(d, bid):
    run = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    for k in ('model', 'agent', 'operator', 'date'):
        if not run.get(k):
            raise ValueError(f'{d}: run.json needs "{k}"')
    want = [p['scan'] for p in q.pages(bid)]
    got = {r['scan']: r for r in load(os.path.join(d, 'pages.jsonl'))}
    if set(got) - set(want):
        raise ValueError(f'{d}: scans not in batch {bid}: {sorted(set(got) - set(want))[:3]}')
    rows, counts = [], {'read': 0, 'blank': 0, 'unreadable': 0, 'repeat': 0, 'missing': 0}
    people = places = corrections = words = 0
    for s in want:
        r = got.get(s)
        if not r:
            counts['missing'] += 1
            continue
        st = r.get('status')
        if st not in STATUS:
            raise ValueError(f'{d}: {s} status must be one of {sorted(STATUS)}')
        counts[st] += 1
        if st == 'read' and not (r.get('english') or '').strip():
            raise ValueError(f'{d}: {s} is marked read but has no english')
        people += len(r.get('people') or [])
        places += len(r.get('places') or [])
        corrections += len(r.get('corrections') or [])
        words += len((r.get('english') or '').split())
        rows.append({k: r.get(k) for k in ('scan', 'status', 'summary', 'english', 'people', 'places', 'dates', 'ships', 'corrections', 'notes', 'repeat_of')})
    return {'batch': bid, 'run': os.path.basename(d), 'label': LABEL, **run, 'highlights': highlights(d, set(want)), 'pages': len(want), **counts,
            'english_words': words, 'people': people, 'places': places, 'corrections': corrections, 'rows': rows}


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
                print(f"{bid}/{name}: {s['read']} of {s['pages']} pages read into English, {s['people']} people, {s['places']} places, {s['corrections']} transcription corrections.")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
