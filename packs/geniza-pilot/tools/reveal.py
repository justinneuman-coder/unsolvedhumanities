"""Lock your English and open the reference.

    python3 -I tools/reveal.py results/G0003/<run>

Run this only after english.jsonl is finished. It records a fingerprint of
english.jsonl in blind.json, so anyone can see the English was written before
anything was opened, then writes work/<batch>/reference.jsonl: the Princeton
Geniza Project's catalogue description of every document and, for the
calibration documents, a scholar's English translation.
"""
import hashlib, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import genizaq as q  # noqa: E402

if len(sys.argv) != 2:
    sys.exit(__doc__)
run = os.path.abspath(sys.argv[1])
bid = os.path.basename(os.path.dirname(run))
if bid not in {b['id'] for b in q.batches()}:
    sys.exit(f'No batch called {bid}. The run folder must be results/<batch>/<run>.')
eng = os.path.join(run, 'english.jsonl')
if not os.path.exists(eng):
    sys.exit('Write english.jsonl first. The reference stays closed until your English is done.')
if os.path.exists(os.path.join(run, 'blind.json')):
    sys.exit('This run has already been revealed. Don\'t change english.jsonl now.')
rec = os.path.join(run, 'records.jsonl')
if not os.path.exists(rec):
    sys.exit('Write records.jsonl first (AGENT.md, step 4). The record of each document is locked together with its English.')
sha = hashlib.sha256(open(eng, 'rb').read()).hexdigest()
rsha = hashlib.sha256(open(rec, 'rb').read()).hexdigest()
json.dump({'english_sha256': sha, 'records_sha256': rsha, 'note': 'english.jsonl and records.jsonl were fixed before the reference was opened.'}, open(os.path.join(run, 'blind.json'), 'w'), indent=1)
d = os.path.join(q.PACK, 'work', bid)
os.makedirs(d, exist_ok=True)
n = 0
with open(os.path.join(d, 'reference.jsonl'), 'w', encoding='utf-8') as fh:
    for k in q.key(bid):
        row = {'id': k['id'], 'arm': k['arm'], 'description': k['description'], 'date': k['date'], 'catalogue_places': k['places']}
        if k['arm'] == 'calibration':
            row.update(scholar_english=k['english'], scholar_english_source=k['english_source'])
            n += 1
        fh.write(json.dumps(row, ensure_ascii=False) + '\n')
print(f'Locked english.jsonl ({sha[:12]}) and records.jsonl ({rsha[:12]}). Reference written to work/{bid}/reference.jsonl: {n} documents have a scholar\'s English.')
