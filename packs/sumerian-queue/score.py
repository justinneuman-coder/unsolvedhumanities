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
import oracc  # noqa: E402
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
    gloss = str(gloss or '').strip()
    if not gloss:
        return False
    if entry['kind'] == 'number':
        return entry['value'] in numbers(gloss)
    if entry['kind'] == 'name':
        a, b = oracc.skeleton(entry['cf']), oracc.skeleton(gloss)
        return bool(a) and bool(b) and (difflib.SequenceMatcher(None, a, b).ratio() >= 0.8 or (len(a) >= 4 and (a in b or b in a)))
    key = terms(entry['gw']) | terms(entry['sense'])
    return bool(key & terms(gloss))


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
        if x.get('id') not in valid:
            raise ValueError(f'{d}: highlight for unknown item {x.get("id")}')
        out.append({k: str(x.get(k, '')) for k in ('id', 'what', 'why', 'quote')})
    return out

def score_run(d, bid):
    run = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    for k in ('model', 'agent', 'operator', 'date'):
        if not run.get(k):
            raise ValueError(f'{d}: run.json needs "{k}"')
    tasks = {t['id']: t for t in q.tasks(bid)}
    key = q.key(bid)
    ans = {r['id']: r for r in load(os.path.join(d, 'answers.jsonl'))}
    if set(ans) - set(tasks):
        raise ValueError(f'{d}: unknown task ids {sorted(set(ans) - set(tasks))[:3]}')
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
    return {'batch': bid, 'run': os.path.basename(d), 'label': LABEL, **run, 'highlights': highlights(d, set(tasks)),
            'tablets': len(tasks), 'drafts': drafts, 'words': n, 'matched': m, 'match_rate': round(m / n, 3) if n else 0,
            'matched_first': first, 'first_rate': round(first / n, 3) if n else 0,
            'by_kind': {k: {'matched': v[0], 'total': v[1], 'rate': round(v[0] / v[1], 3) if v[1] else None} for k, v in tot.items()},
            'rows': rows}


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
                print(f"{bid}/{name}: {s['drafts']}/{s['tablets']} drafts, {s['matched']}/{s['words']} word readings match the dictionary ({s['match_rate']:.0%}).")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
