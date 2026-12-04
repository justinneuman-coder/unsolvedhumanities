"""Shared helpers for the Sumerian work queue. Standard library only."""
import gzip, json, os

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def batches():
    return json.load(open(os.path.join(PACK, 'queue', 'batches.json'), encoding='utf-8'))['batches']


def source(batch_id=None):
    out = []
    with gzip.open(os.path.join(PACK, 'queue', 'source.jsonl.gz'), 'rt', encoding='utf-8') as fh:
        for line in fh:
            r = json.loads(line)
            if batch_id is None or r['batch'] == batch_id:
                out.append(r)
    return out


def done():
    """Batches with at least one complete run. A partial run leaves its batch open for others."""
    root = os.path.join(PACK, 'results')
    out = set()
    if not os.path.isdir(root):
        return out
    for b in os.listdir(root):
        bdir = os.path.join(root, b)
        if not os.path.isdir(bdir):
            continue
        for r in os.listdir(bdir):
            p = os.path.join(bdir, r, 'score.json')
            if os.path.exists(p):
                s = json.load(open(p, encoding='utf-8'))
                if s.get('coverage', 'complete') == 'complete' and not s.get('missing'):
                    out.add(b)
    return out


def tasks(batch_id):
    """The batch as the agent sees it: transliteration only, words numbered per tablet."""
    out = []
    for i, r in enumerate(source(batch_id)):
        k, lines = 0, []
        for ln in r['lines']:
            row = []
            for w in ln['words']:
                k += 1
                row.append([k, w['form']])
            lines.append({'label': ln['label'], 'words': row})
        out.append({'id': f'{batch_id}-{i + 1:02d}', 'pid': r['pid'], 'lines': lines})
    return out


def key(batch_id):
    """The dictionary's reading of every numbered word, by task id."""
    out = {}
    for i, r in enumerate(source(batch_id)):
        k, words = 0, []
        for ln in r['lines']:
            for w in ln['words']:
                k += 1
                words.append({'n': k, **w})
        out[f'{batch_id}-{i + 1:02d}'] = {'pid': r['pid'], 'designation': r['designation'], 'place': r['provenience'],
                                          'genre': r['genre'], 'date': r['date'], 'words': words,
                                          'oracc': f"https://oracc.museum.upenn.edu/epsd2/admin/ur3/{r['pid']}",
                                          'cdli': f"https://cdli.earth/{r['pid']}"}
    return out
