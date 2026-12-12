"""Shared helpers for the Geniza pilot. Standard library only."""
import gzip, json, os

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOWN = ('id', 'pgpid', 'type', 'shelfmark', 'languages', 'text', 'edition', 'source_url', 'license')


def batches():
    return json.load(open(os.path.join(PACK, 'queue', 'batches.json'), encoding='utf-8'))['batches']


def _rows(name, batch_id):
    out = []
    with gzip.open(os.path.join(PACK, 'queue', name), 'rt', encoding='utf-8') as fh:
        for line in fh:
            r = json.loads(line)
            if batch_id is None or r['id'].split('-')[0] == batch_id:
                out.append(r)
    return out


def items(batch_id=None):
    return _rows('items.jsonl.gz', batch_id)


def key(batch_id=None):
    """Closed until english.jsonl is locked: which documents have a scholar's English, and the catalogue descriptions."""
    return _rows('key.jsonl.gz', batch_id)


def done():
    """Batches with at least one complete run."""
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
