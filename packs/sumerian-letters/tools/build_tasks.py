"""Build the task set from an Oracc JSON export of epsd2/admin/ur3.

    python3 -I tools/build_tasks.py ORACC_DIR [--letters 40] [--legal 20] [--probe 15] [--seed 2026]

ORACC_DIR holds catalogue.json and corpusjson/. Writes inside the pack folder:
  tasks/tasks.jsonl    one tablet per line: transliteration only, words numbered
  tasks/probe.jsonl    CDLI numbers only, for the recall test
  tasks/answers.jsonl  ePSD2's gloss for every numbered word (the answer key)
  tasks/manifest.json  how the set was made

Rules (see METHOD.md):
  - Ur III letters and legal texts, any provenience.
  - Every sign intact: nothing missing, damaged, unknown or queried.
  - Every word glossed by ePSD2, every numeral readable.
  - 8 to 60 words.
"""
import argparse, glob, json, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import oracc  # noqa: E402

PACK = os.path.dirname(HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('oracc')
    ap.add_argument('--letters', type=int, default=40)
    ap.add_argument('--legal', type=int, default=20)
    ap.add_argument('--probe', type=int, default=15)
    ap.add_argument('--seed', type=int, default=2026)
    a = ap.parse_args()

    cat = json.load(open(os.path.join(a.oracc, 'catalogue.json'), encoding='utf-8'))['members']
    meta = json.load(open(os.path.join(a.oracc, 'metadata.json'), encoding='utf-8'))
    files = sorted(glob.glob(os.path.join(a.oracc, 'corpusjson', '*.json')))
    pools = {'Letter': [], 'Legal': []}
    for f in files:
        pid, lines, intact = oracc.read(f)
        c = cat.get(pid, {})
        n = sum(len(ln['words']) for ln in lines)
        if intact and 8 <= n <= 60 and c.get('genre') in pools:
            pools[c['genre']].append((pid, lines, c))
    rng = random.Random(a.seed)
    for v in pools.values():
        rng.shuffle(v)
    chosen = pools['Letter'][:a.letters] + pools['Legal'][:a.legal]
    rng.shuffle(chosen)
    pool = pools['Letter'] + pools['Legal']

    tasks, answers = [], []
    for i, (pid, lines, c) in enumerate(chosen):
        tid = f'L{i + 1:03d}'
        k, shown, key = 0, [], []
        for ln in lines:
            row = []
            for w in ln['words']:
                k += 1
                row.append([k, w['form']])
                kind = 'number' if w['pos'] == 'n' else 'name' if w['pos'] in oracc.NAME_POS else 'word'
                entry = {'n': k, 'form': w['form'], 'kind': kind, 'pos': w['pos']}
                if kind == 'number':
                    entry['value'] = w['value']
                else:
                    entry.update(cf=w['cf'], gw=w['gw'], sense=w['sense'])
                key.append(entry)
            shown.append({'label': ln['label'], 'words': row})
        # No CDLI number in the task, so the tablet can't be looked up.
        tasks.append({'id': tid, 'lines': shown})
        answers.append({'id': tid, 'pid': pid, 'designation': c.get('designation'), 'genre': c.get('genre'),
                        'provenience': c.get('provenience'),
                        'date': c.get('date_of_origin'),
                        'oracc': f'https://oracc.museum.upenn.edu/epsd2/admin/ur3/{pid}',
                        'cdli': f'https://cdli.earth/{pid}', 'words': key})

    probe_ids = rng.sample(range(len(answers)), min(a.probe, len(answers)))
    probe = [{'id': f'Q{j + 1:03d}', 'pid': answers[i]['pid']} for j, i in enumerate(probe_ids)]

    out = os.path.join(PACK, 'tasks')
    os.makedirs(out, exist_ok=True)
    for name, rows in (('tasks.jsonl', tasks), ('answers.jsonl', answers), ('probe.jsonl', probe)):
        with open(os.path.join(out, name), 'w', encoding='utf-8') as fh:
            for r in rows:
                fh.write(json.dumps(r, ensure_ascii=False) + '\n')
    with open(os.path.join(out, 'manifest.json'), 'w') as fh:
        json.dump({'source': 'Oracc JSON export of epsd2/admin/ur3 (ePSD2/CDLI Ur III Corpus)',
                   'export_timestamp': meta.get('UTC-timestamp'), 'license': meta.get('license'),
                   'seed': a.seed, 'eligible': len(pool), 'files_read': len(files),
                   'tasks': len(tasks), 'probe': len(probe),
                   'words': sum(len(r['words']) for r in answers)}, fh, indent=2)
    print(f'{len(tasks)} tasks from {len(pool)} eligible tablets, {len(probe)} probe items')


if __name__ == '__main__':
    main()
