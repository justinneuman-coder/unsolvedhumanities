"""Build the task set from a local copy of EDH.

    python3 -I tools/make_tasks.py EDH_DIR [--n 200] [--probe 50] [--seed 2026]

Writes, inside the pack folder:
  tasks/tasks.jsonl    one inscription per line, one carved word hidden
  tasks/probe.jsonl    catalogue numbers only, for the recall test
  tasks/answers.jsonl  the hidden words (the answer key)
  tasks/manifest.json  how the set was made

Rules (see METHOD.md). Task set v1 was built with --rules 1.
  - Latin editions only.
  - The hidden word is made entirely of clean letters: carved, certain, not an
    abbreviation, not supplied by an editor.
  - It has at least 4 letters, is not a Roman numeral, and appears only once in
    the inscription.
  - The inscription has at least 8 words.
"""
import argparse, glob, json, os, random, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import epidoc  # noqa: E402

PACK = os.path.dirname(HERE)
NUMERAL = re.compile(r'^[IVXLCDM]+$')
COMMIT = '45f166654ab4551a1954617a0df8e56fa7724ccb'


def candidates(ws, rules):
    counts = {}
    for w, _ in ws:
        counts[epidoc.norm(w)] = counts.get(epidoc.norm(w), 0) + 1
    out = []
    for i, (w, clean) in enumerate(ws):
        if not clean or not re.fullmatch(r'[A-Za-z]{4,}', w):
            continue
        if NUMERAL.match(w) or counts[epidoc.norm(w)] > 1:
            continue
        # Rules 2: all-capital strings are letters EDH could not interpret, not words.
        if rules >= 2 and w.isupper():
            continue
        out.append(i)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('edh')
    ap.add_argument('--n', type=int, default=200)
    ap.add_argument('--probe', type=int, default=50)
    ap.add_argument('--seed', type=int, default=2026)
    ap.add_argument('--rules', type=int, default=2, help='1 reproduces task set v1')
    ap.add_argument('--out', default=os.path.join(PACK, 'tasks'))
    a = ap.parse_args()

    files = sorted(glob.glob(os.path.join(a.edh, 'inscriptions', '**', '*.xml'), recursive=True))
    rng = random.Random(a.seed)
    rng.shuffle(files)
    tasks, answers = [], []
    seen = 0
    for f in files:
        if len(tasks) == a.n:
            break
        seen += 1
        r = epidoc.read(f)
        if not r:
            continue
        hd, lang, tokens = r
        if lang != 'la':
            continue
        ws = epidoc.words(tokens)
        if len(ws) < 8:
            continue
        if a.rules >= 2 and any('#' in w for w, _ in ws):
            continue  # Rules 2: skip texts carrying EDH's raw variant notation
        c = candidates(ws, a.rules)
        if not c:
            continue
        k = rng.choice(c)
        hidden = ws[k][0]
        shown = ' '.join(f'[MASK:{len(hidden)}]' if i == k else w for i, (w, _) in enumerate(ws))
        tid = f'T{len(tasks) + 1:03d}'
        # The task carries no catalogue number, so an agent can't look the stone up.
        tasks.append({'id': tid, 'letters': len(hidden), 'text': shown})
        answers.append({'id': tid, 'hd': hd, 'answer': hidden,
                        'source': f'https://edh.ub.uni-heidelberg.de/edh/inschrift/{hd}',
                        # Carved words, for scoring the recall test without the full corpus.
                        'carved': sorted({epidoc.norm(w) for w, ok in ws if ok and len(epidoc.norm(w)) >= 3})})

    probe_ids = rng.sample(range(len(tasks)), min(a.probe, len(tasks)))
    probe = [{'id': f'P{j + 1:03d}', 'hd': answers[i]['hd']} for j, i in enumerate(probe_ids)]

    os.makedirs(a.out, exist_ok=True)
    def dump(name, rows):
        with open(os.path.join(a.out, name), 'w', encoding='utf-8') as fh:
            for row in rows:
                fh.write(json.dumps(row, ensure_ascii=False) + '\n')
    dump('tasks.jsonl', tasks)
    dump('probe.jsonl', probe)
    dump('answers.jsonl', answers)
    with open(os.path.join(a.out, 'manifest.json'), 'w') as fh:
        json.dump({'edh_commit': COMMIT, 'seed': a.seed, 'rules': a.rules, 'tasks': len(tasks),
                   'probe': len(probe), 'files_examined': seen,
                   'license': 'CC BY-SA 4.0, derived from the Epigraphic Database Heidelberg'}, fh, indent=2)
    print(f'{len(tasks)} tasks, {len(probe)} probe items, from {seen} files examined')


if __name__ == '__main__':
    main()
