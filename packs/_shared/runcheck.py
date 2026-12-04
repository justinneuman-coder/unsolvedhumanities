"""Shared validation for queue runs (Cape letters, Egyptian, Sumerian).

Every queue scorer uses these checks so the rules can't drift apart:

- run.json may describe the run but may not set anything the scorer computes
  (labels, counts, rows, batch or run ids). Unknown keys are rejected.
- A run is "complete" unless run.json says "coverage": "partial". A complete
  run must cover every item in its batch. Duplicate or unknown ids always fail.
- A highlight's quote must appear word for word in the run's own answer for
  that item. Highlights are capped at five.

Standard library only. Errors name the run folder and the exact item id.
"""
import json, os, re, unicodedata

REQUIRED = ('model', 'agent', 'operator', 'date')
# What a contributor may say about a run. Everything else is computed by the scorer.
META = {'model', 'model_id', 'agent', 'operator', 'date', 'notes', 'settings', 'coverage', 'tools', 'web_search',
        'reference_exposure', 'prompt_sha256', 'images', 'image_checked_scans', 'context_date_scan', 'letter_date'}
COVERAGE = ('complete', 'partial')
MAX_HIGHLIGHTS = 5


class RunError(ValueError):
    pass


def run_meta(d, computed):
    """Read run.json, enforce required and allowed keys, and refuse any computed key."""
    p = os.path.join(d, 'run.json')
    try:
        run = json.load(open(p, encoding='utf-8'))
    except (OSError, ValueError) as e:
        raise RunError(f'{d}: run.json is missing or not valid JSON ({e})')
    if not isinstance(run, dict):
        raise RunError(f'{d}: run.json must be an object')
    clash = sorted(set(run) & set(computed))
    if clash:
        raise RunError(f'{d}: run.json may not set {clash}; the scorer computes those')
    unknown = sorted(set(run) - META)
    if unknown:
        raise RunError(f'{d}: run.json has keys we do not accept: {unknown}. Allowed: {sorted(META)}')
    for k in REQUIRED:
        if not str(run.get(k) or '').strip():
            raise RunError(f'{d}: run.json needs "{k}"')
    cov = run.get('coverage', 'complete')
    if cov not in COVERAGE:
        raise RunError(f'{d}: run.json "coverage" must be one of {COVERAGE}')
    run['coverage'] = cov
    return run


def load_rows(d, name, key, valid):
    """Read a JSONL file of answers keyed by `key`. Fails on bad JSON, a missing key, duplicates and unknown ids."""
    p = os.path.join(d, name)
    if not os.path.exists(p):
        raise RunError(f'{d}: {name} is missing')
    rows = {}
    with open(p, encoding='utf-8') as fh:
        for i, line in enumerate(fh, 1):
            if not line.strip():
                continue
            try:
                r = json.loads(line)
            except ValueError as e:
                raise RunError(f'{d}: {name} line {i} is not valid JSON ({e})')
            if not isinstance(r, dict) or not r.get(key):
                raise RunError(f'{d}: {name} line {i} has no "{key}"')
            k = r[key]
            if k in rows:
                raise RunError(f'{d}: {name} has {k} twice (line {i})')
            if k not in valid:
                raise RunError(f'{d}: {name} line {i}: {k} is not in this batch')
            rows[k] = r
    return rows


def require_coverage(d, run, got, want):
    missing = [w for w in want if w not in got]
    if run['coverage'] == 'complete' and missing:
        raise RunError(f'{d}: complete run is missing {len(missing)} item(s): {missing[:5]}. '
                       'Cover them, or set "coverage": "partial" in run.json.')
    return missing


def norm(s):
    s = unicodedata.normalize('NFKC', str(s or ''))
    s = s.replace('’', "'").replace('‘', "'").replace('“', '"').replace('”', '"')
    s = s.replace('—', '-').replace('–', '-').replace('…', '...')
    return re.sub(r'\s+', ' ', s).strip().lower()


def highlights(d, key, valid, answer_for):
    """Validate highlights.json. `answer_for(id)` returns the run's own English for that item."""
    p = os.path.join(d, 'highlights.json')
    if not os.path.exists(p):
        return []
    try:
        h = json.load(open(p, encoding='utf-8'))
    except ValueError as e:
        raise RunError(f'{d}: highlights.json is not valid JSON ({e})')
    if not isinstance(h, list):
        raise RunError(f'{d}: highlights.json must be a list')
    if len(h) > MAX_HIGHLIGHTS:
        raise RunError(f'{d}: highlights.json has {len(h)} items; the most is {MAX_HIGHLIGHTS}')
    out = []
    for i, x in enumerate(h, 1):
        if not isinstance(x, dict):
            raise RunError(f'{d}: highlight {i} must be an object')
        k = x.get(key)
        if k not in valid:
            raise RunError(f'{d}: highlight {i} is for {k!r}, which is not in this batch')
        q = norm(x.get('quote'))
        if not q:
            raise RunError(f'{d}: highlight {i} ({k}) has no quote')
        a = norm(answer_for(k))
        q2 = q.strip('"\'. ')
        if q2 not in a:
            raise RunError(f'{d}: highlight {i} ({k}): its quote does not appear in the run\'s English for {k}. '
                           'Quote your own English word for word.')
        out.append({key: k, **{f: str(x.get(f, '')) for f in ('what', 'why', 'quote')}})
    return out
