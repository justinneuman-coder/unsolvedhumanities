"""Score every run in results/.

    python3 -I score.py            score all runs, write results/<run>/score.json
    python3 -I score.py --check    fail if any committed score.json is stale or a run is malformed

A run folder holds:
  run.json        who ran it, with which model and agent, and when
  recall.jsonl    {"id": "P001", "recitation": "..."}  one line per probe item, answered FIRST
  answers.jsonl   {"id": "T001", "guesses": ["word", ...]}  up to three guesses per task

Scoring:
  top-1    first guess matches the carved word
  top-3    any of the first three guesses matches
  Words match ignoring case, punctuation, u/v and i/j.
  recall   for each probe item, the share of the inscription's carved words that
           appear in the recitation. An item counts as recalled at 50% or more.
Flagged tasks: in task set v1, a hidden word in capitals is a string of letters
EDH could not interpret. Those tasks count in the headline score, and are flagged
so the score without them can also be shown.
Standard library only.
"""
import json, os, sys

PACK = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(PACK, 'tools'))
import epidoc  # noqa: E402

LABEL = 'Unverified. Not yet reviewed by an epigrapher.'


def load(path):
    with open(path, encoding='utf-8') as fh:
        return [json.loads(line) for line in fh if line.strip()]


def load_submission(path, expected_ids, field):
    """Read a complete submission without silently overwriting or coercing rows."""
    expected = set(expected_ids)
    records = {}
    with open(path, encoding='utf-8') as fh:
        for line_number, line in enumerate(fh, 1):
            if not line.strip():
                continue
            where = f'{path}:{line_number}'
            try:
                row = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f'{where}: invalid JSON ({exc.msg})') from exc
            if not isinstance(row, dict):
                raise ValueError(f'{where}: expected a JSON object')
            rid = row.get('id')
            if not isinstance(rid, str) or not rid.strip():
                raise ValueError(f'{where}: id must be a nonempty string')
            if rid not in expected:
                raise ValueError(f'{where}: unknown id "{rid}"')
            if rid in records:
                raise ValueError(f'{where}: duplicate id "{rid}"')
            value = row.get(field)
            if field == 'guesses':
                if (not isinstance(value, list) or len(value) > 3
                        or any(not isinstance(g, str) or not g.strip() for g in value)):
                    raise ValueError(f'{where}: guesses must be a list of at most '
                                     'three nonempty strings; use [] to abstain')
            elif not isinstance(value, str):
                raise ValueError(f'{where}: recitation must be a string; use "" for no recall')
            records[rid] = row
    missing = expected - set(records)
    if missing:
        raise ValueError(f'{path}: missing ids {sorted(missing)[:5]}')
    return records


def score_run(d, tasks, key, probe):
    path = os.path.join(d, 'run.json')
    with open(path, encoding='utf-8') as fh:
        run = json.load(fh)
    if not isinstance(run, dict):
        raise ValueError(f'{path}: expected a JSON object')
    for k in ('model', 'agent', 'operator', 'date'):
        if not isinstance(run.get(k), str) or not run[k].strip():
            raise ValueError(f'{path}: "{k}" must be a nonempty string')
    if {'run', 'label'} & set(run):
        raise ValueError(f'{path}: run and label are reserved for the scorer')
    ans = load_submission(os.path.join(d, 'answers.jsonl'), tasks, 'guesses')
    rec = load_submission(os.path.join(d, 'recall.jsonl'),
                          (p['id'] for p in probe), 'recitation')

    rows, top1, top3 = [], 0, 0
    for tid, t in tasks.items():
        guesses = ans[tid]['guesses']
        target = epidoc.norm(key[tid]['answer'])
        rank = next((i + 1 for i, g in enumerate(guesses) if epidoc.norm(g) == target), None)
        top1 += rank == 1
        top3 += rank is not None
        # A known defect of task set v1: some hidden "words" are strings of letters
        # EDH could not interpret. They stay in the headline score and are flagged.
        flagged = key[tid]['answer'].isupper()
        rows.append({'id': tid, 'hd': key[tid]['hd'], 'source': key[tid]['source'],
                     'text': t['text'], 'answer': key[tid]['answer'], 'guesses': guesses,
                     'rank': rank, 'flagged': flagged})

    by_hd = {r['hd']: r for r in key.values()}
    probe_rows, recalled = [], 0
    for p in probe:
        carved = set(by_hd[p['hd']]['carved'])
        said = {epidoc.norm(w) for w in rec[p['id']]['recitation'].split()}
        share = round(len(carved & said) / len(carved), 3) if carved else 0.0
        recalled += share >= 0.5
        probe_rows.append({'id': p['id'], 'hd': p['hd'], 'share': share})

    n = len(tasks)
    return {
        'run': os.path.basename(d), 'label': LABEL, **run,
        'tasks': n, 'answered': sum(1 for r in rows if r['guesses']),
        'top1': top1, 'top3': top3,
        'top1_rate': round(top1 / n, 3), 'top3_rate': round(top3 / n, 3),
        'flagged': sum(r['flagged'] for r in rows),
        'top1_unflagged': sum(1 for r in rows if r['rank'] == 1 and not r['flagged']),
        'probe': len(probe), 'recalled': recalled,
        'recall_rate': round(recalled / len(probe), 3) if probe else None,
        'mean_recall_share': round(sum(r['share'] for r in probe_rows) / len(probe_rows), 3) if probe_rows else None,
        'rows': rows, 'probe_rows': probe_rows,
    }


def main():
    check = '--check' in sys.argv
    tasks = {r['id']: r for r in load(os.path.join(PACK, 'tasks', 'tasks.jsonl'))}
    key = {r['id']: r for r in load(os.path.join(PACK, 'tasks', 'answers.jsonl'))}
    probe = load(os.path.join(PACK, 'tasks', 'probe.jsonl'))
    root = os.path.join(PACK, 'results')
    bad = 0
    for name in sorted(os.listdir(root)):
        d = os.path.join(root, name)
        if not os.path.isdir(d):
            continue
        s = score_run(d, tasks, key, probe)
        out = json.dumps(s, ensure_ascii=False, indent=1) + '\n'
        path = os.path.join(d, 'score.json')
        if check:
            if not os.path.exists(path) or open(path, encoding='utf-8').read() != out:
                print(f'{name}: score.json is missing or out of date. Run score.py and commit.')
                bad += 1
        else:
            open(path, 'w', encoding='utf-8').write(out)
        print(f"{name}: top-1 {s['top1']}/{s['tasks']}, top-3 {s['top3']}/{s['tasks']}, "
              f"recalled {s['recalled']}/{s['probe']} ({s['model']})")
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
