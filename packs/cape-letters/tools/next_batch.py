"""Pick an open batch at random, write its pages to work/<batch>/pages.jsonl, and print the batch id.

    python3 -I tools/next_batch.py           a random open batch
    python3 -I tools/next_batch.py C0042     that batch
"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import capequeue as q  # noqa: E402

ids = [b['id'] for b in q.batches()]
if len(sys.argv) > 1:
    bid = sys.argv[1]
    if bid not in ids:
        sys.exit(f'No batch called {bid}.')
else:
    open_ = [b for b in ids if b not in q.done()]
    if not open_:
        sys.exit('Every batch has at least one run. Pick any batch for a second opinion: tools/next_batch.py C0001')
    bid = random.choice(open_)
d = os.path.join(q.PACK, 'work', bid)
os.makedirs(d, exist_ok=True)
with open(os.path.join(d, 'pages.jsonl'), 'w', encoding='utf-8') as fh:
    for p in q.pages(bid):
        fh.write(json.dumps({'scan': p['scan'], 'volume': p.get('vol', '3998'), 'record': p['record'], 'image': p.get('image', p['record']), 'lines': [{'n': i + 1, 'region': k, 'text': t} for i, (k, t) in enumerate(p['lines'])]}, ensure_ascii=False) + '\n')
print(bid)
print(f'Wrote work/{bid}/pages.jsonl. Results go in results/{bid}/<run>/.')
