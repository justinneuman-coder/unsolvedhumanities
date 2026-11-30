"""Pick an open batch at random and write its sentences, WITHOUT the reference translations,
to work/<batch>/sentences.jsonl. Prints the batch id.

    python3 -I tools/next_batch.py           a random open batch
    python3 -I tools/next_batch.py E0042     that batch
"""
import json, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import egyptq as q  # noqa: E402

ids = [b['id'] for b in q.batches()]
if len(sys.argv) > 1:
    bid = sys.argv[1]
    if bid not in ids:
        sys.exit(f'No batch called {bid}.')
else:
    open_ = [b for b in ids if b not in q.done()]
    if not open_:
        sys.exit('Every batch has at least one run. Pick any batch for a second opinion: tools/next_batch.py E0001')
    bid = random.choice(open_)
d = os.path.join(q.PACK, 'work', bid)
os.makedirs(d, exist_ok=True)
with open(os.path.join(d, 'sentences.jsonl'), 'w', encoding='utf-8') as fh:
    for s in q.sentences(bid):
        fh.write(json.dumps({k: s[k] for k in ('id', 'phase', 'hieroglyphs', 'transliteration', 'glossing', 'from', 'to')}, ensure_ascii=False) + '\n')
print(bid)
print(f'Wrote work/{bid}/sentences.jsonl. Results go in results/{bid}/<run>/.')
