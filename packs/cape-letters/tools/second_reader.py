"""Second reader for Cape batches: a different AI checks an existing draft.

    python3 -I tools/second_reader.py passages <batch>              show the blind passages for each page
    python3 -I tools/second_reader.py seal <reviews/batch/folder>   lock blind.jsonl, then show the draft

The blind step comes first so the second reader can't simply approve what it is
shown. `seal` records a SHA-256 of blind.jsonl in sealed.json before printing
the draft. The scorer refuses a review whose blind.jsonl changed afterwards.
This is an honour system: we can't see what the AI looked at before sealing.
Standard library only.
"""
import ast, datetime, hashlib, json, os, sys

TOOLS = os.path.dirname(os.path.abspath(__file__))
PACK = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
import capequeue as q  # noqa: E402

PER_PAGE = 3     # passages per page
SPAN = 3         # lines per passage


def text_lines(page):
    raw = page['lines']
    rows = ast.literal_eval(raw) if isinstance(raw, str) else raw
    return [str(r[1]).strip() for r in rows if isinstance(r, (list, tuple)) and len(r) > 1 and r[0] != 'page-number' and str(r[1]).strip()]


def passages(page):
    """Up to three short passages, spread across the page, chosen the same way every time."""
    lines = text_lines(page)
    if len(lines) < 2:
        return []
    n = len(lines)
    starts = sorted({max(0, min(n - SPAN, round(n * f) - 1)) for f in (0.2, 0.5, 0.8)})
    out = []
    for i, s in enumerate(starts[:PER_PAGE], 1):
        out.append({'id': f'P{i}', 'from_line': s + 1, 'to_line': min(n, s + SPAN), 'dutch': ' / '.join(lines[s:s + SPAN])})
    return out


def batch_passages(bid):
    return {p['scan']: passages(p) for p in q.pages(bid)}


def cmd_passages(bid):
    for p in q.pages(bid):
        ps = passages(p)
        print(f"## {p['scan']}  (image: {p['image']})")
        if not ps:
            print('   No text on this page. Leave it out of blind.jsonl.\n')
            continue
        for x in ps:
            print(f"   {x['id']}, lines {x['from_line']} to {x['to_line']}: {x['dutch']}")
        print()


def cmd_seal(folder):
    folder = os.path.abspath(folder)
    run = json.load(open(os.path.join(folder, 'run.json'), encoding='utf-8'))
    bid = os.path.basename(os.path.dirname(folder))
    target = os.path.join(PACK, 'results', bid, run['reviews'], 'pages.jsonl')
    blind = os.path.join(folder, 'blind.jsonl')
    if not os.path.exists(blind):
        sys.exit('Write blind.jsonl first.')
    if os.path.exists(os.path.join(folder, 'sealed.json')):
        sys.exit('Already sealed. Do not change blind.jsonl now.')
    sha = hashlib.sha256(open(blind, 'rb').read()).hexdigest()
    json.dump({'blind_sha256': sha, 'sealed_at': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')},
              open(os.path.join(folder, 'sealed.json'), 'w'), indent=1)
    print(f'Sealed blind.jsonl ({sha[:12]}). Here is the draft you are checking:\n')
    for line in open(target, encoding='utf-8'):
        r = json.loads(line)
        print(f"## {r['scan']}  [{r.get('status')}]")
        print((r.get('english') or '(no English)').strip(), '\n')


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == 'passages':
        cmd_passages(sys.argv[2])
    elif len(sys.argv) == 3 and sys.argv[1] == 'seal':
        cmd_seal(sys.argv[2])
    else:
        sys.exit(__doc__)
