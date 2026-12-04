"""Shared helpers for the Egyptian queue. Standard library only."""
import gzip, json, os

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def batches():
    return json.load(open(os.path.join(PACK, 'queue', 'batches.json'), encoding='utf-8'))['batches']


def sentences(batch_id=None):
    out = []
    with gzip.open(os.path.join(PACK, 'queue', 'sentences.jsonl.gz'), 'rt', encoding='utf-8') as fh:
        for line in fh:
            s = json.loads(line)
            if batch_id is None or s['batch'] == batch_id:
                out.append(s)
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
