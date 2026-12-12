"""Rebuild the pilot queue from the Princeton Geniza Project datasets.

    python3 -I tools/build_queue.py /path/to/pgp-metadata/data

Reads documents.csv, footnotes.csv and sources.csv from a checkout of
https://github.com/princetongenizalab/pgp-metadata at the commit recorded in
SOURCE_MANIFEST.json, and writes queue/items.jsonl.gz (what the agent sees),
queue/key.jsonl.gz (what stays closed until the English is locked) and
queue/batches.json. The rules are in METHOD.md. Standard library only.
"""
import csv, gzip, io, json, os, random, sys

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEED, BATCHES, CAL_PER, OPEN_PER = 2026, 16, 2, 3
TYPES = ('Letter', 'Legal document')
MIN_CHARS, MAX_CHARS, MIN_ENGLISH = 400, 3000, 200
csv.field_size_limit(10 ** 9)


def read(d, name):
    with open(os.path.join(d, name), encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))


def latin_share(s):
    letters = [c for c in s if c.isalpha()]
    return sum(c.isascii() for c in letters) / max(1, len(letters))


def write_gz(path, rows):
    raw = ''.join(json.dumps(r, ensure_ascii=False, sort_keys=True) + '\n' for r in rows).encode('utf-8')
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode='wb', mtime=0, filename='') as z:
        z.write(raw)
    open(path, 'wb').write(buf.getvalue())


def main(d):
    unpublished = {r['slug'] for r in read(d, 'sources.csv') if r['source_type'] == 'Unpublished'}
    notes = {}
    for r in read(d, 'footnotes.csv'):
        notes.setdefault(r['document_id'], []).append(r)
    cal, open_ = [], []
    for doc in read(d, 'documents.csv'):
        if doc['type'] not in TYPES or not doc['description'].strip():
            continue
        fs = notes.get(doc['pgpid'], [])
        eds = [r for r in fs if r['doc_relation'] == 'Digital Edition' and r['content'].strip()]
        if len(eds) != 1 or eds[0]['source_slug'] not in unpublished:
            continue
        text = eds[0]['content'].strip()
        if not MIN_CHARS <= len(text) <= MAX_CHARS:
            continue
        trs = [r for r in fs if 'Translation' in r['doc_relation']]
        row = {'doc': doc, 'text': text, 'edition': eds[0]['source'].strip()}
        if not trs and doc['has_translation'] == 'N':
            open_.append(row)
            continue
        dig = [r for r in trs if r['doc_relation'] == 'Digital Translation' and r['content'].strip()]
        if len(trs) == 1 and len(dig) == 1 and dig[0]['source_slug'] in unpublished:
            eng = dig[0]['content'].strip()
            if latin_share(eng) > 0.8 and len(eng) >= MIN_ENGLISH:
                cal.append({**row, 'english': eng, 'english_source': dig[0]['source'].strip()})
    key = lambda r: int(r['doc']['pgpid'])
    cal.sort(key=key); open_.sort(key=key)
    rng = random.Random(SEED)
    rng.shuffle(cal); rng.shuffle(open_)
    if len(cal) < BATCHES * CAL_PER or len(open_) < BATCHES * OPEN_PER:
        sys.exit('Not enough documents pass the rules.')
    items, keys, batches = [], [], []
    for b in range(BATCHES):
        bid = f'G{b + 1:04d}'
        rows = [('calibration', cal.pop(0)) for _ in range(CAL_PER)] + [('open', open_.pop(0)) for _ in range(OPEN_PER)]
        rng.shuffle(rows)
        ids = []
        for n, (arm, r) in enumerate(rows, 1):
            doc, iid = r['doc'], f'{bid}-{n}'
            ids.append(iid)
            items.append({'id': iid, 'batch': bid, 'pgpid': int(doc['pgpid']), 'type': doc['type'], 'shelfmark': doc['shelfmark'],
                          'languages': ', '.join(x for x in (doc['languages_primary'], doc['languages_secondary']) if x),
                          'text': r['text'], 'edition': r['edition'], 'source_url': doc['url'], 'license': 'CC BY-NC 4.0'})
            places = sorted({x.strip() for f in ('origin', 'destination', 'location', 'mentioned') for x in doc[f].split(',') if x.strip()})
            keys.append({'id': iid, 'arm': arm, 'description': doc['description'].strip(), 'places': places,
                         'date': doc['doc_date_standard'] or doc['inferred_date_standard'],
                         'english': r.get('english', ''), 'english_source': r.get('english_source', '')})
        batches.append({'id': bid, 'item_count': len(ids), 'item_ids': ids})
    write_gz(os.path.join(PACK, 'queue', 'items.jsonl.gz'), items)
    write_gz(os.path.join(PACK, 'queue', 'key.jsonl.gz'), keys)
    json.dump({'schema_version': 1, 'seed': SEED, 'item_count': len(items), 'pool': {'calibration': len(cal) + BATCHES * CAL_PER, 'open': len(open_) + BATCHES * OPEN_PER}, 'batches': batches},
              open(os.path.join(PACK, 'queue', 'batches.json'), 'w', encoding='utf-8'), indent=1)
    print(f'{len(items)} documents in {len(batches)} batches; pool was {len(cal) + BATCHES * CAL_PER} calibration and {len(open_) + BATCHES * OPEN_PER} open.')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
