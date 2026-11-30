"""Lock your English and reveal the Egyptologists' German translations.

    python3 -I tools/reveal.py results/E0042/<run>

Run this only after english.jsonl is finished. It records a fingerprint of
english.jsonl in blind.json, so anyone can see the English was written before
the reference was opened, then writes work/<batch>/reference.jsonl.
"""
import hashlib, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import egyptq as q  # noqa: E402

if len(sys.argv) != 2:
    sys.exit(__doc__)
run = os.path.abspath(sys.argv[1])
bid = os.path.basename(os.path.dirname(run))
eng = os.path.join(run, 'english.jsonl')
if not os.path.exists(eng):
    sys.exit('Write english.jsonl first. The reference stays closed until your English is done.')
if os.path.exists(os.path.join(run, 'blind.json')):
    sys.exit('This run has already been revealed. Don\'t change english.jsonl now.')
sha = hashlib.sha256(open(eng, 'rb').read()).hexdigest()
json.dump({'english_sha256': sha, 'note': 'english.jsonl was fixed before the reference translations were opened.'}, open(os.path.join(run, 'blind.json'), 'w'), indent=1)
d = os.path.join(q.PACK, 'work', bid)
os.makedirs(d, exist_ok=True)
with open(os.path.join(d, 'reference.jsonl'), 'w', encoding='utf-8') as fh:
    for s in q.sentences(bid):
        fh.write(json.dumps({'id': s['id'], 'german': s['de']}, ensure_ascii=False) + '\n')
print(f'Locked english.jsonl ({sha[:12]}). Reference translations written to work/{bid}/reference.jsonl.')
