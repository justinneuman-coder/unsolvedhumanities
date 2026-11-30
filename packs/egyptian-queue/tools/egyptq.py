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
    root = os.path.join(PACK, 'results')
    return {b for b in os.listdir(root) if os.path.isdir(os.path.join(root, b))} if os.path.isdir(root) else set()
