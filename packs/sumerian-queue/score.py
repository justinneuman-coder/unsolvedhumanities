"""Score every run in results/<batch>/<run>/.

    python3 -I score.py            score all runs, write results/<run>/score.json
    python3 -I score.py --check    fail if any committed score.json is stale or a run is malformed

A run folder holds:
  run.json        who ran it, with which model and agent, and when
  answers.jsonl   {"id": "B0042-01", "glosses": {"1": "2", "2": "lamb", ...}, "translation": "..."}

What is scored, word by word, against ePSD2's lemmatization:
  number   the gloss contains the numeral's value (2(diš) -> 2, 1(u) -> 10, 1/2(diš) -> 1/2)
  name     the gloss spells the same name, ignoring hyphens, accents and subscripts
           (Lu-dingira matches Ludiŋirak); similarity 0.8 or more
  word     the gloss shares a content word with ePSD2's guide word or sense, after
           light stemming (gloss "received" matches sense "to receive")
First-gloss score (added after the first run, disclosed in METHOD.md): the same
check using only the text before the first comma of each gloss, so listing
alternatives ("to take, seize") can't raise the score.
The English translation is NOT scored by code. It is the draft for scholars to judge.
Standard library only.
"""
import difflib, json, os, re, sys

PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
sys.path.insert(0, os.path.join(PACK, '..', '_shared'))
import oracc  # noqa: E402
import runcheck as rc  # noqa: E402
import uhqueue as q  # noqa: E402

LABEL = 'Unverified. Not yet reviewed by an Assyriologist.'
STOP = set('a an the of to for and or in on at by be as with from one is it its someone something thing type kind '
           'sb sth etc'.split())


def stem(w):
    w = w.lower()
    for suf, rep in (('ies', 'y'), ('ing', ''), ('ed', ''), ('es', ''), ('s', ''), ('e', '')):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            return w[: len(w) - len(suf)] + rep
    return w


def terms(s):
    return {stem(t) for t in re.findall(r'[a-zA-Z]+', s or '') if t.lower() not in STOP and len(t) > 1}


def numbers(s):
    out = set()
    for a, b in re.findall(r'(\d+)\s*/\s*(\d+)', s or ''):
        out.add(round(int(a) / int(b), 4))
    for a in re.findall(r'(?<![\d/])(\d+)(?![\d/])', s or ''):
        out.add(int(a))
    return out


def match(entry, gloss):
    """Lexical agreement with ePSD2, a diagnostic only. Guards against padded or fragmentary answers."""
    gloss = str(gloss or '').strip()
    if not gloss:
        return False
    if entry['kind'] == 'number':
        ns = numbers(gloss)
        # One number, or the first number given, must be the value: "3, 5 or 7" doesn't match 5.
        first = re.search(r'\d+(?:\s*/\s*\d+)?', gloss)
        lead = numbers(first.group(0)) if first else set()
        return entry['value'] in ns and (len(ns) == 1 or entry['value'] in lead)
    if entry['kind'] == 'name':
        a, b = oracc.skeleton(entry['cf']), oracc.skeleton(gloss)
        if not a or not b:
            return False
        if difflib.SequenceMatcher(None, a, b).ratio() >= 0.8:
            return True
        short, long_ = sorted((a, b), key=len)
        # A fragment counts only if it is most of the name, not two letters of it.
        return len(short) >= 4 and len(short) >= 0.6 * len(long_) and short in long_
    key = terms(entry['gw']) | terms(entry['sense'])
    got = terms(gloss)
    if len(got) > 6:
        return False  # a list of guesses is not a gloss
    return bool(key & got)


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]



COMPUTED = ('batch', 'run', 'label', 'highlights', 'tablets', 'drafts', 'words', 'matched', 'match_rate', 'matched_first', 'first_rate', 'by_kind', 'rows', 'missing')


def score_run(d, bid):
    run = rc.run_meta(d, COMPUTED)
    tasks = {t['id']: t for t in q.tasks(bid)}
    key = q.key(bid)
    ans = rc.load_rows(d, 'answers.jsonl', 'id', set(tasks))
    missing = rc.require_coverage(d, run, ans, list(tasks))
    rows, tot, first, drafts = [], {'number': [0, 0], 'name': [0, 0], 'word': [0, 0]}, 0, 0
    for tid, t in tasks.items():
        a = ans.get(tid, {})
        g = {str(k): v for k, v in (a.get('glosses') or {}).items()}
        words = []
        for e in key[tid]['words']:
            ok = match(e, g.get(str(e['n'])))
            ok1 = match(e, str(g.get(str(e['n'])) or '').split(',')[0])
            first += ok1
            tot[e['kind']][0] += ok
            tot[e['kind']][1] += 1
            words.append({'n': e['n'], 'form': e['form'], 'kind': e['kind'], 'gloss': g.get(str(e['n']), ''),
                          'epsd2': (str(e['value']) if e['kind'] == 'number' else
                                    e['cf'] if e['kind'] == 'name' else f"{e['gw']} ({e['sense']})"),
                          'ok': ok, 'ok_first': ok1})
        tr = (a.get('translation') or '').strip()
        drafts += bool(tr)
        k = key[tid]
        rows.append({'id': tid, 'pid': k['pid'], 'designation': k['designation'], 'place': k['place'], 'genre': k['genre'],
                     'date': k['date'], 'oracc': k['oracc'], 'cdli': k['cdli'], 'lines': t['lines'], 'translation': tr,
                     'words': words, 'matched': sum(w['ok'] for w in words), 'total': len(words)})
    m = sum(v[0] for v in tot.values())
    n = sum(v[1] for v in tot.values())
    hl = rc.highlights(d, 'id', set(tasks), lambda k: (ans.get(k) or {}).get('translation', ''))
    return {**run, 'batch': bid, 'run': os.path.basename(d), 'label': LABEL, 'highlights': hl,
            'tablets': len(tasks), 'missing': len(missing), 'drafts': drafts, 'words': n, 'matched': m, 'match_rate': round(m / n, 3) if n else 0,
            'matched_first': first, 'first_rate': round(first / n, 3) if n else 0,
            'by_kind': {k: {'matched': v[0], 'total': v[1], 'rate': round(v[0] / v[1], 3) if v[1] else None} for k, v in tot.items()},
            'rows': rows}


# ---------- Second reader: reviews/<batch>/<folder>/ (rules in packs/_shared/second.py) ----------
import ast  # noqa: E402
import second  # noqa: E402


def _lines(t):
    ls = ast.literal_eval(t['lines']) if isinstance(t['lines'], str) else t['lines']
    return [(ln['label'], ' '.join(w[1] for w in ln['words'])) for ln in ls]


class SumerianAdapter(second.Adapter):
    pack_dir = PACK
    answers = 'answers.jsonl'
    key = 'id'
    source_name = 'transliteration'

    def items(self, bid):
        return [t['id'] for t in q.tasks(bid)]

    def english(self, row):
        return row.get('translation') or ''

    def source(self, bid):
        return {t['id']: ' '.join(x for _, x in _lines(t)) for t in q.tasks(bid)}

    def passages(self, bid):
        # Tablets are short: the reviewer reads the whole tablet blind.
        return {t['id']: [{'id': 'P1', 'text': ' / '.join(f'{l}: {x}' for l, x in _lines(t))}] for t in q.tasks(bid)}


ADAPTER = SumerianAdapter()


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
                print(f"{bid}/{name}: {s['drafts']}/{s['tablets']} drafts, {s['matched']}/{s['words']} word readings match the dictionary ({s['match_rate']:.0%}).")
    bad += second.walk_reviews(ADAPTER, check)
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
