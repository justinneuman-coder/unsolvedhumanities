"""Bring run folders that arrived as zip files into the repository, or refuse them.

    python3 -I tools/intake.py --credit "AJ GHP" <file.zip> [<file.zip> ...]

Each zip holds one run folder for one queue, with paths relative to that queue's
pack folder: results/<batch>/<run>/... or reviews/<batch>/<run>/... A zip may also
be a bundle of such zips. The queue is read from the zip's name
(egyptian-queue-E0237.zip -> packs/egyptian-queue).

Nothing in a zip is ever executed. A folder is accepted only if every rule below
holds; otherwise it is left out and the reason is printed. Rules:
  - the zip name starts with the name of a queue pack that exists;
  - every path is results/ or reviews/, then a batch id, then one run folder, then a file;
  - only .json, .jsonl and .md files, each under 1 MB, at most 40 per folder, no links;
  - the run folder is not already in the repository;
  - run.json names the operator given by --credit;
  - the batch exists in the queue, and the pack's own scorer accepts the folder.

Prints one JSON line per folder and a last line {"accepted": n, "refused": n}.
Exit code 0 if at least one folder was accepted and none refused, 2 if any was
refused, 3 if nothing was accepted. Standard library only.
"""
import io, json, os, re, shutil, subprocess, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH_RE = re.compile(r'^(results|reviews)/([A-Z][0-9]{4})/([0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9][a-z0-9-]{1,60})/([A-Za-z0-9_.-]{1,60})$')
EXT = ('.json', '.jsonl', '.md')
MAX_FILE, MAX_FILES, MAX_ZIP = 1_000_000, 40, 20_000_000


def packs():
    base = os.path.join(ROOT, 'packs')
    return sorted(p for p in os.listdir(base) if os.path.isdir(os.path.join(base, p, 'queue')))


def pack_of(name):
    stem = os.path.basename(name).lower()
    for p in sorted(packs(), key=len, reverse=True):
        if stem.startswith(p + '-') or re.match(r'^[0-9a-f]{8}-' + re.escape(p) + '-', stem):
            return p
    return None


def read_zip(data, label, depth=0):
    """Yield (label, pack, {relative path: bytes}) for each run-folder zip, opening bundles one level deep."""
    if len(data) > MAX_ZIP:
        yield label, None, 'zip is larger than 20 MB'
        return
    try:
        z = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        yield label, None, 'not a zip file'
        return
    infos = [i for i in z.infolist() if not i.is_dir()]
    inner = [i for i in infos if i.filename.lower().endswith('.zip')]
    if inner and len(inner) == len(infos) and depth == 0:
        for i in inner:
            if i.file_size > MAX_ZIP:
                yield i.filename, None, 'zip is larger than 20 MB'
                continue
            yield from read_zip(z.read(i), os.path.basename(i.filename), 1)
        return
    files = {}
    for i in infos:
        if (i.external_attr >> 28) == 0xA:
            yield label, None, f'{i.filename}: links are not allowed'
            return
        if i.file_size > MAX_FILE:
            yield label, None, f'{i.filename}: larger than 1 MB'
            return
        files[i.filename] = z.read(i)
    yield label, pack_of(label), files


def check_paths(files):
    if not files:
        return None, 'empty zip'
    if len(files) > MAX_FILES:
        return None, f'more than {MAX_FILES} files'
    folders = set()
    for name in files:
        m = PATH_RE.match(name)
        if not m:
            return None, f'{name}: path is not results/<batch>/<run>/<file> or reviews/<batch>/<run>/<file>'
        if not name.lower().endswith(EXT) or name.split('/')[-1].startswith('.'):
            return None, f'{name}: only .json, .jsonl and .md files are accepted'
        folders.add('/'.join(name.split('/')[:3]))
    if len(folders) != 1:
        return None, 'a zip must hold exactly one run folder'
    return folders.pop(), None


def score(pack):
    """Run the pack's scorer over everything; return (ok, last lines of output)."""
    p = subprocess.run([sys.executable, '-I', 'score.py'], cwd=os.path.join(ROOT, 'packs', pack),
                       capture_output=True, text=True, timeout=600)
    lines = (p.stdout + p.stderr).strip().splitlines()
    return p.returncode == 0, lines


def take(label, pack, files, credit):
    if pack is None:
        return 'refused', 'the zip name does not start with the name of a queue pack'
    folder, why = check_paths(files)
    if why:
        return 'refused', why
    kind, batch, run = folder.split('/')
    dest = os.path.join(ROOT, 'packs', pack, folder)
    if os.path.exists(dest):
        return 'already-present', f'packs/{pack}/{folder}'
    try:
        meta = json.loads(files[f'{folder}/run.json'].decode('utf-8'))
    except (KeyError, ValueError, UnicodeDecodeError):
        return 'refused', 'run.json is missing or is not JSON'
    if not isinstance(meta, dict) or meta.get('operator') != credit:
        return 'refused', f'run.json operator is not "{credit}"'
    for name, data in files.items():
        try:
            data.decode('utf-8')
        except UnicodeDecodeError:
            return 'refused', f'{name}: not UTF-8 text'
    os.makedirs(dest)
    try:
        for name, data in files.items():
            if name.endswith('/score.json'):
                continue  # always regenerated here, never trusted
            with open(os.path.join(dest, name.split('/')[-1]), 'wb') as fh:
                fh.write(data)
        ok, tail = score(pack)
        if not ok or not os.path.exists(os.path.join(dest, 'score.json')):
            said = [t for t in tail if batch in t and run not in t] or [t for t in tail if run in t] or tail[-1:]
            raise ValueError('the scorer refused it: ' + ' | '.join(said)[:400])
    except Exception as e:  # leave nothing behind
        shutil.rmtree(dest, ignore_errors=True)
        parent = os.path.dirname(dest)
        if os.path.isdir(parent) and not os.listdir(parent):
            os.rmdir(parent)
        score(pack)
        return 'refused', str(e)
    summary = ''
    try:
        s = json.load(open(os.path.join(dest, 'score.json'), encoding='utf-8'))
        keys = ('same', 'close', 'different') if kind == 'results' else ('agree', 'minor', 'dispute')
        summary = ', '.join(f'{s[k]} {k}' for k in keys if k in s)
    except Exception:
        pass
    return 'accepted', f'packs/{pack}/{folder}' + (f' ({summary})' if summary else '')


def main(argv):
    if len(argv) < 4 or argv[1] != '--credit':
        sys.exit(__doc__)
    credit, paths = argv[2], argv[3:]
    counts = {'accepted': 0, 'refused': 0, 'already-present': 0}
    for p in paths:
        try:
            data = open(p, 'rb').read()
        except OSError as e:
            print(json.dumps({'zip': os.path.basename(p), 'status': 'refused', 'detail': str(e)}))
            counts['refused'] += 1
            continue
        for label, pack, files in read_zip(data, os.path.basename(p)):
            status, detail = ('refused', files) if isinstance(files, str) else take(label, pack, files, credit)
            counts[status] += 1
            print(json.dumps({'zip': label, 'status': status, 'detail': detail}, ensure_ascii=False))
    print(json.dumps(counts))
    sys.exit(2 if counts['refused'] else 0 if counts['accepted'] else 3)


if __name__ == '__main__':
    main(sys.argv)
