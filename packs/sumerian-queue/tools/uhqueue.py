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
    root = os.path.join(PACK, 'results')
    return {b for b in os.listdir(root) if os.path.isdir(os.path.join(root, b))} if os.path.isdir(root) else set()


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
