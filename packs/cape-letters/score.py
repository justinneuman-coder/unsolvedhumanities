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


# ---------- Second reader: reviews/<batch>/<folder>/ (rules in packs/_shared/second.py) ----------
import ast  # noqa: E402
import second  # noqa: E402
sys.path.insert(0, os.path.join(PACK, 'tools'))
import second_reader as sr  # noqa: E402


class CapeAdapter(second.Adapter):
    pack_dir = PACK
    answers = 'pages.jsonl'
    key = 'scan'
    source_name = 'machine transcription'

    def items(self, bid):
        return [p['scan'] for p in q.pages(bid)]

    def english(self, row):
        return row.get('english') or ''

    def drafted(self, row):
        return row.get('status') == 'read' and bool(self.english(row).strip())

    def source(self, bid):
        out = {}
        for p in q.pages(bid):
            rows = ast.literal_eval(p['lines']) if isinstance(p['lines'], str) else p['lines']
            out[p['scan']] = ' '.join(str(r[1]) for r in rows if isinstance(r, (list, tuple)) and len(r) > 1)
        return out

    def passages(self, bid):
        return {s: [{'id': x['id'], 'text': x['dutch']} for x in ps] for s, ps in sr.batch_passages(bid).items()}


ADAPTER = CapeAdapter()


def score_review(d, bid):
    return second.score_review(d, bid, ADAPTER)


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
    bad += second.walk_reviews(ADAPTER, check)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
