"""Tests for tools/intake.py: what an emailed zip may and may not put in the repository.

    python3 -I -m unittest discover -s tests -v

Only the refusal paths are run here, so nothing is written to packs/.
"""
import importlib.util, io, json, os, unittest, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('intake', os.path.join(ROOT, 'tools', 'intake.py'))
intake = importlib.util.module_from_spec(spec)
spec.loader.exec_module(intake)

RUN = 'results/E0001/2026-12-07-tester-test-model'
GOOD = {f'{RUN}/run.json': json.dumps({'model': 'Test model', 'operator': 'Tester'}).encode(),
        f'{RUN}/english.jsonl': b'{}\n'}


def zipped(files, link=None):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, data in files.items():
            info = zipfile.ZipInfo(name)
            if name == link:
                info.external_attr = 0xA1ED << 16
            z.writestr(info, data)
    return buf.getvalue()


def first(data, label='egyptian-queue-E0001.zip'):
    return next(intake.read_zip(data, label))


class IntakeTests(unittest.TestCase):
    def refuse(self, files, needle, label='egyptian-queue-E0001.zip', credit='Tester'):
        lab, pack, got = first(zipped(files), label)
        status, detail = ('refused', got) if isinstance(got, str) else intake.take(lab, pack, got, credit)
        self.assertEqual(status, 'refused', detail)
        self.assertIn(needle, detail)

    def test_paths_outside_results_and_reviews(self):
        for bad in ('../../build.mjs', 'worker/index.js', 'results/E0001/run.json',
                    f'{RUN}/sub/x.json', '/etc/passwd', 'results/E0001/../../../x/run.json',
                    'tools/egyptq.py', 'results/e0001/2026-12-07-a-b/run.json'):
            self.refuse({**GOOD, bad: b'{}'}, 'path is not')

    def test_file_types(self):
        for bad in (f'{RUN}/score.py', f'{RUN}/page.html', f'{RUN}/x.sh', f'{RUN}/.hidden.json'):
            self.refuse({**GOOD, bad: b'x'}, 'only .json')

    def test_two_folders_in_one_zip(self):
        self.refuse({**GOOD, 'results/E0002/2026-12-07-tester-test-model/run.json': b'{}'}, 'exactly one run folder')

    def test_unknown_queue(self):
        self.refuse(GOOD, 'queue pack', label='latin-inscriptions-E0001.zip')
        self.refuse(GOOD, 'queue pack', label='E0001.zip')

    def test_operator_must_match_credit(self):
        self.refuse(GOOD, 'operator is not', credit='Somebody Else')
        self.refuse({k: v for k, v in GOOD.items() if not k.endswith('run.json')}, 'run.json is missing')

    def test_binary_and_oversized(self):
        self.refuse({**GOOD, f'{RUN}/notes.md': b'\xff\xfe\x00bad'}, 'not UTF-8')
        lab, pack, got = first(zipped({**GOOD, f'{RUN}/big.json': b' ' * (intake.MAX_FILE + 1)}))
        self.assertIn('larger than 1 MB', got)

    def test_links_refused(self):
        name = f'{RUN}/link.json'
        lab, pack, got = first(zipped({**GOOD, name: b'/etc/passwd'}, link=name))
        self.assertIn('links are not allowed', got)

    def test_not_a_zip(self):
        lab, pack, got = first(b'not a zip at all')
        self.assertEqual(got, 'not a zip file')

    def test_existing_folder_is_left_alone(self):
        packdir = os.path.join(ROOT, 'packs', 'egyptian-queue', 'results', 'E0001')
        run = sorted(os.listdir(packdir))[0]
        folder = f'results/E0001/{run}'
        status, detail = intake.take('x', 'egyptian-queue', {f'{folder}/run.json': b'{"operator": "Tester"}'}, 'Tester')
        self.assertEqual(status, 'already-present')

    def test_bundle_of_zips_is_opened_one_level(self):
        inner = zipped(GOOD)
        outs = list(intake.read_zip(zipped({'egyptian-queue-E0001.zip': inner, 'sumerian-queue-B0001.zip': inner}), 'bundle.zip'))
        self.assertEqual([o[1] for o in outs], ['egyptian-queue', 'sumerian-queue'])
        deep = zipped({'egyptian-queue-E0001.zip': zipped({'egyptian-queue-E0001.zip': inner})})
        lab, pack, got = first(deep, 'bundle.zip')
        self.assertEqual(intake.take(lab, pack, got, 'Tester')[0], 'refused')


if __name__ == '__main__':
    unittest.main()
