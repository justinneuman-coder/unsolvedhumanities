"""Regression tests for the queue scorers (audit of 4 December 2026, UH-10, UH-13 to UH-16).

    python3 -I -m unittest discover -s tests -v

Each test builds a throwaway run folder with synthetic answers for a real batch,
runs the scorer's own score_run, and checks that the bad case fails with the
exact item named, or that a good case passes. Nothing in results/ is touched.
These tests check structure and bookkeeping. They say nothing about whether
any translation is right.
"""
import importlib.util, json, os, shutil, sys, tempfile, unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_scorer(pack):
    path = os.path.join(ROOT, 'packs', pack, 'score.py')
    spec = importlib.util.spec_from_file_location(f'score_{pack.replace("-", "_")}', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


cape = load_scorer('cape-letters')
sumer = load_scorer('sumerian-queue')
egypt = load_scorer('egyptian-queue')
RunError = cape.rc.RunError

RUN = {'model': 'Test model', 'agent': 'test', 'operator': 'tester', 'date': '2026-12-04'}


class Tmp(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(prefix='uh-test-')

    def tearDown(self):
        shutil.rmtree(self.d, ignore_errors=True)

    def write(self, name, obj):
        with open(os.path.join(self.d, name), 'w', encoding='utf-8') as fh:
            if isinstance(obj, list) and name.endswith('.jsonl'):
                fh.write(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in obj))
            else:
                json.dump(obj, fh, ensure_ascii=False)

    def fails(self, fn, *args, contains=''):
        with self.assertRaises(RunError) as cm:
            fn(*args)
        if contains:
            self.assertIn(contains, str(cm.exception))
        return str(cm.exception)


class CapeTests(Tmp):
    BID = 'C0001'

    def setUp(self):
        super().setUp()
        self.scans = [p['scan'] for p in cape.q.pages(self.BID)]

    def good_rows(self):
        return [{'scan': s, 'status': 'read', 'english': f'Page {i} says the ship arrived.'} for i, s in enumerate(self.scans)]

    def test_complete_run_passes(self):
        self.write('run.json', RUN); self.write('pages.jsonl', self.good_rows())
        s = cape.score_run(self.d, self.BID)
        self.assertEqual(s['read'], len(self.scans)); self.assertEqual(s['missing'], 0)
        self.assertEqual(s['label'], cape.LABEL)

    def test_empty_answers_fail_when_complete(self):
        self.write('run.json', RUN); self.write('pages.jsonl', [])
        self.fails(cape.score_run, self.d, self.BID, contains='missing')

    def test_partial_run_is_allowed_and_counted(self):
        self.write('run.json', {**RUN, 'coverage': 'partial'}); self.write('pages.jsonl', self.good_rows()[:3])
        s = cape.score_run(self.d, self.BID)
        self.assertEqual(s['coverage'], 'partial'); self.assertEqual(s['missing'], len(self.scans) - 3)

    def test_duplicate_scan_fails(self):
        rows = self.good_rows(); rows.append(dict(rows[0]))
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains=self.scans[0])

    def test_unknown_scan_fails(self):
        rows = self.good_rows(); rows.append({'scan': 'NL-HaNA_1.04.02_0000_0001', 'status': 'read', 'english': 'x'})
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains='NL-HaNA_1.04.02_0000_0001')

    def test_blank_page_with_prose_fails(self):
        rows = self.good_rows(); rows[1]['status'] = 'blank'
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains=self.scans[1])

    def test_repeat_of_itself_fails(self):
        rows = self.good_rows(); rows[1] = {'scan': self.scans[1], 'status': 'repeat', 'repeat_of': self.scans[1]}
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains='itself')

    def test_repeat_of_unknown_scan_fails(self):
        rows = self.good_rows(); rows[1] = {'scan': self.scans[1], 'status': 'repeat', 'repeat_of': 'nowhere'}
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains='not a scan in this volume')

    def test_repeat_loop_fails(self):
        rows = self.good_rows()
        rows[1] = {'scan': self.scans[1], 'status': 'repeat', 'repeat_of': self.scans[2]}
        rows[2] = {'scan': self.scans[2], 'status': 'repeat', 'repeat_of': self.scans[1]}
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.fails(cape.score_run, self.d, self.BID, contains='loop')

    def test_valid_repeat_passes(self):
        rows = self.good_rows(); rows[1] = {'scan': self.scans[1], 'status': 'repeat', 'repeat_of': self.scans[0]}
        self.write('run.json', RUN); self.write('pages.jsonl', rows)
        self.assertEqual(cape.score_run(self.d, self.BID)['repeat'], 1)

    def test_run_json_cannot_set_label(self):
        self.write('run.json', {**RUN, 'label': 'Reviewed by a specialist'}); self.write('pages.jsonl', self.good_rows())
        self.fails(cape.score_run, self.d, self.BID, contains='label')

    def test_run_json_unknown_key_fails(self):
        self.write('run.json', {**RUN, 'verified': True}); self.write('pages.jsonl', self.good_rows())
        self.fails(cape.score_run, self.d, self.BID, contains='verified')

    def test_highlight_quote_must_be_in_answer(self):
        self.write('run.json', RUN); self.write('pages.jsonl', self.good_rows())
        self.write('highlights.json', [{'scan': self.scans[0], 'what': 'x', 'why': 'y', 'quote': 'A dragon flew over the fort.'}])
        self.fails(cape.score_run, self.d, self.BID, contains='does not appear')

    def test_highlight_quote_from_answer_passes(self):
        self.write('run.json', RUN); self.write('pages.jsonl', self.good_rows())
        self.write('highlights.json', [{'scan': self.scans[0], 'what': 'x', 'why': 'y', 'quote': '"the ship arrived."'}])
        self.assertEqual(len(cape.score_run(self.d, self.BID)['highlights']), 1)

    def test_too_many_highlights_fail(self):
        self.write('run.json', RUN); self.write('pages.jsonl', self.good_rows())
        self.write('highlights.json', [{'scan': self.scans[0], 'what': 'x', 'why': 'y', 'quote': 'the ship arrived'}] * 6)
        self.fails(cape.score_run, self.d, self.BID, contains='most is 5')

    def test_bad_json_line_names_the_line(self):
        self.write('run.json', RUN)
        with open(os.path.join(self.d, 'pages.jsonl'), 'w') as fh:
            fh.write('{"scan": "x"\n')
        self.fails(cape.score_run, self.d, self.BID, contains='line 1')


class EgyptTests(Tmp):
    BID = 'E0001'

    def test_duplicate_sentence_fails(self):
        ids = [s['id'] for s in egypt.q.sentences(self.BID)]
        self.write('run.json', RUN)
        self.write('english.jsonl', [{'id': i, 'english': 'x'} for i in ids] + [{'id': ids[0], 'english': 'y'}])
        self.fails(egypt.score_run, self.d, self.BID, contains=ids[0])


class SumerianMatchTests(unittest.TestCase):
    def test_number_padding_does_not_match(self):
        self.assertFalse(sumer.match({'kind': 'number', 'value': 5}, '3, 5 or 7'))
        self.assertTrue(sumer.match({'kind': 'number', 'value': 5}, '5 sheep'))

    def test_short_name_fragment_does_not_match(self):
        e = {'kind': 'name', 'cf': 'Lu-Ningirsu'}
        self.assertFalse(sumer.match(e, 'Lu'))
        self.assertTrue(sumer.match(e, 'Lu-Ningirsu'))

    def test_word_padding_does_not_match(self):
        e = {'kind': 'word', 'gw': 'sheep', 'sense': 'sheep'}
        self.assertFalse(sumer.match(e, 'sheep goat ox cow donkey pig dog lamb'))
        self.assertTrue(sumer.match(e, 'sheep'))


class SecondReaderTests(Tmp):
    BID = 'C1589'

    def setUp(self):
        super().setUp()
        import hashlib, sys
        sys.path.insert(0, os.path.join(ROOT, 'packs', 'cape-letters', 'tools'))
        import second_reader as sr
        self.sr = sr
        rdir = os.path.join(ROOT, 'packs', 'cape-letters', 'results', self.BID)
        self.target = sorted(os.listdir(rdir))[0]
        self.draft = {}
        with open(os.path.join(rdir, self.target, 'pages.jsonl'), encoding='utf-8') as fh:
            for line in fh:
                r = json.loads(line); self.draft[r['scan']] = r
        self.read = [s for s, r in self.draft.items() if r.get('status') == 'read']
        exp = sr.batch_passages(self.BID)
        blind = [{'scan': s, 'passages': {x['id']: 'my reading' for x in exp.get(s, [])}} for s in self.read]
        self.write('blind.jsonl', blind)
        sha = hashlib.sha256(open(os.path.join(self.d, 'blind.jsonl'), 'rb').read()).hexdigest()
        self.write('sealed.json', {'blind_sha256': sha})
        self.meta = {'model': 'Reader Model 9', 'agent': 'test', 'operator': 'tester', 'date': '2026-12-04', 'reviews': self.target}

    def agree_all(self):
        return [{'scan': s, 'verdict': 'agree', 'summary': 'Fine.'} for s in self.read]

    def test_clean_review_passes(self):
        self.write('run.json', self.meta); self.write('verdicts.jsonl', self.agree_all())
        s = cape.score_review(self.d, self.BID)
        self.assertEqual(s['agree'], len(self.read))

    def test_same_model_is_refused(self):
        tm = json.load(open(os.path.join(ROOT, 'packs', 'cape-letters', 'results', self.BID, self.target, 'run.json')))
        self.write('run.json', {**self.meta, 'model': tm['model'], 'model_id': tm.get('model_id', '')} if tm.get('model_id') else {**self.meta, 'model': tm['model']})
        self.write('verdicts.jsonl', self.agree_all())
        self.fails(cape.score_review, self.d, self.BID, contains='different model')

    def test_blind_changed_after_seal_fails(self):
        self.write('run.json', self.meta); self.write('verdicts.jsonl', self.agree_all())
        with open(os.path.join(self.d, 'blind.jsonl'), 'a') as fh:
            fh.write('\n')
        self.fails(cape.score_review, self.d, self.BID, contains='changed after it was sealed')

    def test_dispute_quote_must_be_in_draft(self):
        v = self.agree_all(); s0 = self.read[0]
        v[0] = {'scan': s0, 'verdict': 'dispute', 'disputes': [{'kind': 'number', 'draft': 'nine hundred dragons', 'proposed': 'x', 'dutch': 'x'}]}
        self.write('run.json', self.meta); self.write('verdicts.jsonl', v)
        self.fails(cape.score_review, self.d, self.BID, contains='word for word')

    def test_agree_with_disputes_fails(self):
        v = self.agree_all(); v[0]['disputes'] = [{'kind': 'sense', 'draft': 'a', 'proposed': 'b', 'dutch': 'c'}]
        self.write('run.json', self.meta); self.write('verdicts.jsonl', v)
        self.fails(cape.score_review, self.d, self.BID, contains='use "minor"')

    def test_missing_verdict_fails(self):
        self.write('run.json', self.meta); self.write('verdicts.jsonl', self.agree_all()[1:])
        self.fails(cape.score_review, self.d, self.BID, contains='no verdict')


    def test_substantive_minor_becomes_dispute(self):
        s0 = self.read[0]
        words = ' '.join(self.draft[s0]['english'].split()[:3])
        src = cape.ADAPTER.source(self.BID)[s0].split()[:2]
        v = self.agree_all()
        v[0] = {'scan': s0, 'verdict': 'minor', 'disputes': [{'kind': 'who-did-what', 'draft': words, 'proposed': 'x', 'source': ' '.join(src)}]}
        self.write('run.json', self.meta); self.write('verdicts.jsonl', v)
        out = cape.score_review(self.d, self.BID)
        row = [r for r in out['rows'] if r['scan'] == s0][0]
        self.assertEqual(row['verdict'], 'dispute'); self.assertEqual(row['given_verdict'], 'minor')


class EgyptSecondReaderTests(Tmp):
    BID = 'E0002'

    def test_clean_review_and_same_model(self):
        import hashlib
        ad = egypt.ADAPTER
        rdir = os.path.join(ROOT, 'packs', 'egyptian-queue', 'results', self.BID)
        target = sorted(os.listdir(rdir))[0]
        ids = ad.items(self.BID)
        self.write('blind.jsonl', [{'id': i, 'passages': {'P1': 'mine'}} for i in ids])
        sha = hashlib.sha256(open(os.path.join(self.d, 'blind.jsonl'), 'rb').read()).hexdigest()
        self.write('sealed.json', {'blind_sha256': sha})
        self.write('verdicts.jsonl', [{'id': i, 'verdict': 'agree'} for i in ids])
        self.write('run.json', {**RUN, 'model': 'Reader Model 9', 'reviews': target})
        self.assertEqual(egypt.second.score_review(self.d, self.BID, ad)['agree'], len(ids))
        tm = json.load(open(os.path.join(rdir, target, 'run.json')))
        self.write('run.json', {**RUN, 'model': tm['model'], 'reviews': target})
        self.fails(egypt.second.score_review, self.d, self.BID, ad, contains='different model')


if __name__ == '__main__':
    unittest.main()
