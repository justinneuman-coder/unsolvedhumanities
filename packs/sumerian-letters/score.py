"""Score every run in results/.

    python3 -I score.py            score all runs, write results/<run>/score.json
    python3 -I score.py --check    fail if any committed score.json is stale or a run is malformed

A run folder holds:
  run.json        who ran it, with which model and agent, and when
  recall.jsonl    {"id": "Q001", "recitation": "..."}   answered FIRST
  answers.jsonl   {"id": "S001", "glosses": {"1": "2", "2": "lamb", ...}, "translation": "..."}

What is scored, word by word, against ePSD2's lemmatization:
  number   the gloss contains the numeral's value (2(diš) -> 2, 1(u) -> 10, 1/2(diš) -> 1/2)
  name     the gloss spells the same name, ignoring hyphens, accents and subscripts
           (Lu-dingira matches Ludiŋirak); similarity 0.8 or more
  word     the gloss shares a content word with ePSD2's guide word or sense, after
           light stemming (gloss "received" matches sense "to receive")
One meaning per word: only the text before the first comma or semicolon of a
gloss is scored, so listing alternatives can't raise the score. Hyphenated
dictionary words also match written solid (cup-bearer, cupbearer).
The English translation is NOT scored by code. It is the draft for scholars to judge.
Standard library only.
"""
import difflib, json, os, re, sys

PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
import oracc  # noqa: E402

LABEL = 'Unverified. Not yet reviewed by an Assyriologist.'
# Task set v1 of this pack asks for ONE meaning per word, so only the text before
# the first comma or semicolon of a gloss is scored.
STOP = set('a an the of to for and or in on at by be as with from one is it its someone something thing type kind '
           'sb sth etc'.split())


def stem(w):
    w = w.lower()
    for suf, rep in (('ies', 'y'), ('ing', ''), ('ed', ''), ('es', ''), ('s', ''), ('e', '')):
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            return w[: len(w) - len(suf)] + rep
    return w


def terms(s):
    s = s or ''
    joined = re.findall(r'[a-zA-Z]+(?:-[a-zA-Z]+)+', s)  # cup-bearer also counts as cupbearer
    words = re.findall(r'[a-zA-Z]+', s) + [j.replace('-', '') for j in joined]
    return {stem(t) for t in words if t.lower() not in STOP and len(t) > 1}


def numbers(s):
    out = set()
    for a, b in re.findall(r'(\d+)\s*/\s*(\d+)', s or ''):
        out.add(round(int(a) / int(b), 4))
    for a in re.findall(r'(?<![\d/])(\d+)(?![\d/])', s or ''):
        out.add(int(a))
    return out


def match(entry, gloss):
    gloss = re.split(r'[,;]', str(gloss or ''))[0].strip()
    if not gloss:
        return False
    # Same guards as the Sumerian queue scorer (audit UH-10): no credit for padded or fragmentary answers.
    if entry['kind'] == 'number':
        ns = numbers(gloss)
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
        return len(short) >= 4 and len(short) >= 0.6 * len(long_) and short in long_
    key = terms(entry['gw']) | terms(entry['sense'])
    got = terms(gloss)
    if len(got) > 6:
        return False
    return bool(key & got)


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]


def plain(s):
    return oracc.skeleton(s)


def score_run(d, tasks, key, probe):
    run = json.load(open(os.path.join(d, 'run.json'), encoding='utf-8'))
    for k in ('model', 'agent', 'operator', 'date'):
        if not run.get(k):
            raise ValueError(f'{d}: run.json needs "{k}"')
    ans = {r['id']: r for r in load(os.path.join(d, 'answers.jsonl'))}
    rec = {r['id']: r for r in load(os.path.join(d, 'recall.jsonl'))}
    if set(ans) - set(tasks):
        raise ValueError(f'{d}: unknown task ids')

    rows, tot = [], {'number': [0, 0], 'name': [0, 0], 'word': [0, 0]}
    first = 0
    drafts = 0
    for tid, t in tasks.items():
        a = ans.get(tid, {})
        g = {str(k): v for k, v in (a.get('glosses') or {}).items()}
        words = []
        for e in key[tid]['words']:
            ok = match(e, g.get(str(e['n'])))
            ok1 = ok
            first += ok1
            tot[e['kind']][0] += ok
            tot[e['kind']][1] += 1
            words.append({'n': e['n'], 'form': e['form'], 'kind': e['kind'], 'gloss': g.get(str(e['n']), ''),
                          'epsd2': (str(e['value']) if e['kind'] == 'number' else
                                    e['cf'] if e['kind'] == 'name' else f"{e['gw']} ({e['sense']})"),
                          'ok': ok, 'ok_first': ok1})
        tr = (a.get('translation') or '').strip()
        drafts += bool(tr)
        rows.append({'id': tid, 'pid': key[tid]['pid'], 'designation': key[tid]['designation'],
                     'genre': key[tid].get('genre'),
                     'oracc': key[tid]['oracc'], 'cdli': key[tid]['cdli'], 'lines': t['lines'],
                     'translation': tr, 'words': words,
                     'matched': sum(w['ok'] for w in words), 'total': len(words)})

    by_pid = {r['pid']: r for r in key.values()}
    probe_rows, recalled = [], 0
    for p in probe:
        forms = {plain(w['form']) for w in by_pid[p['pid']]['words'] if w['kind'] != 'number'} - {''}
        said = {plain(x) for x in re.split(r'\s+', rec.get(p['id'], {}).get('recitation', ''))} - {''}
        share = round(len(forms & said) / len(forms), 3) if forms else 0.0
        recalled += share >= 0.5
        probe_rows.append({'id': p['id'], 'pid': p['pid'], 'share': share})

    m = sum(v[0] for v in tot.values())
    n = sum(v[1] for v in tot.values())
    return {
        **run, 'run': os.path.basename(d), 'label': LABEL,
        'tablets': len(tasks), 'drafts': drafts,
        'words': n, 'matched': m, 'match_rate': round(m / n, 3),
        'matched_first': first, 'first_rate': round(first / n, 3),
        'by_kind': {k: {'matched': v[0], 'total': v[1], 'rate': round(v[0] / v[1], 3) if v[1] else None} for k, v in tot.items()},
        'probe': len(probe), 'recalled': recalled,
        'rows': rows, 'probe_rows': probe_rows,
    }


def main():
    check = '--check' in sys.argv
    tasks = {r['id']: r for r in load(os.path.join(PACK, 'tasks', 'tasks.jsonl'))}
    key = {r['id']: r for r in load(os.path.join(PACK, 'tasks', 'answers.jsonl'))}
    probe = load(os.path.join(PACK, 'tasks', 'probe.jsonl'))
    root = os.path.join(PACK, 'results')
    bad = 0
    for name in sorted(os.listdir(root)):
        d = os.path.join(root, name)
        if not os.path.isdir(d):
            continue
        s = score_run(d, tasks, key, probe)
        out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
        path = os.path.join(d, 'score.json')
        if check:
            if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                print(f'{name}: score.json is missing or out of date. Run score.py and commit.')
                bad += 1
        else:
            open(path, 'w', encoding='utf-8').write(out)
        k = s['by_kind']
        print(f"{name}: {s['matched']}/{s['words']} words ({s['match_rate']:.1%}); numbers {k['number']['matched']}/{k['number']['total']}, "
              f"names {k['name']['matched']}/{k['name']['total']}, words {k['word']['matched']}/{k['word']['total']}; "
              f"recalled {s['recalled']}/{s['probe']}; {s['drafts']} drafts ({s['model']})")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
