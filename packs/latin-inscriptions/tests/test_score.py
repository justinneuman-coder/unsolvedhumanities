"""Submission validation and scoring regressions; standard library only."""
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


PACK = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location('latin_score', PACK / 'score.py')
score = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(score)


class SubmissionTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.pack = Path(self.tmp.name)
        self.run = self.pack / 'results' / 'demo'
        self.run.mkdir(parents=True)
        self.tasks = {
            'T001': {'id': 'T001', 'text': '[MASK:6] pater'},
            'T002': {'id': 'T002', 'text': '[MASK:7] filia'},
        }
        self.key = {
            'T001': {'id': 'T001', 'answer': 'Iulius', 'hd': 'HD001',
                     'source': 'https://example.org/HD001', 'carved': ['iulius', 'pater']},
            'T002': {'id': 'T002', 'answer': 'Aurelia', 'hd': 'HD002',
                     'source': 'https://example.org/HD002', 'carved': ['aurelia', 'filia']},
        }
        self.probe = [{'id': 'P001', 'hd': 'HD001'}]
        self.metadata = {'model': 'Test model', 'agent': 'Test agent',
                         'operator': 'Test operator', 'date': '2026-11-28'}
        self.answers = [{'id': 'T001', 'guesses': ['JULIUS!']},
                        {'id': 'T002', 'guesses': ['Maria', 'Aurelia']}]
        self.recall = [{'id': 'P001', 'recitation': 'Iulius pater'}]
        self.write_metadata(self.metadata)
        self.write_rows('answers.jsonl', self.answers)
        self.write_rows('recall.jsonl', self.recall)

    def write_metadata(self, value):
        (self.run / 'run.json').write_text(json.dumps(value), encoding='utf-8')

    def write_rows(self, name, rows):
        (self.run / name).write_text(
            ''.join(json.dumps(row) + '\n' for row in rows), encoding='utf-8')

    def result(self):
        return score.score_run(str(self.run), self.tasks, self.key, self.probe)

    def test_valid_run_preserves_scoring_and_normalization(self):
        result = self.result()
        self.assertEqual((result['top1'], result['top3'], result['answered']), (1, 2, 2))
        self.assertEqual((result['top1_rate'], result['top3_rate']), (0.5, 1.0))
        self.assertEqual((result['recalled'], result['mean_recall_share']), (1, 1.0))
        self.assertEqual([row['rank'] for row in result['rows']], [1, 2])
        self.assertEqual(result['label'], score.LABEL)

    def test_explicit_abstentions_are_valid(self):
        self.write_rows('answers.jsonl', [{'id': tid, 'guesses': []} for tid in self.tasks])
        self.write_rows('recall.jsonl', [{'id': 'P001', 'recitation': ''}])
        result = self.result()
        self.assertEqual((result['top1'], result['top3'], result['answered']), (0, 0, 0))
        self.assertEqual(result['recalled'], 0)

    def test_blank_lines_and_record_order_do_not_change_scores(self):
        expected = self.result()
        self.write_rows('answers.jsonl', list(reversed(self.answers)))
        with (self.run / 'answers.jsonl').open('a', encoding='utf-8') as fh:
            fh.write('\n \n')
        self.assertEqual(self.result(), expected)

    def test_duplicate_ids_are_rejected_in_both_submissions(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            with self.subTest(file=name):
                self.write_rows(name, rows + [rows[0]])
                with self.assertRaisesRegex(ValueError, name + r'.*: duplicate id'):
                    self.result()
                self.write_rows(name, rows)

    def test_unknown_ids_are_rejected_in_both_submissions(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            with self.subTest(file=name):
                self.write_rows(name, rows + [{**rows[0], 'id': 'UNKNOWN'}])
                with self.assertRaisesRegex(ValueError, name + r'.*: unknown id'):
                    self.result()
                self.write_rows(name, rows)

    def test_missing_records_are_rejected_including_empty_files(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            for remaining in [rows[1:], []]:
                with self.subTest(file=name, count=len(remaining)):
                    self.write_rows(name, remaining)
                    with self.assertRaisesRegex(ValueError, name + r': missing ids'):
                        self.result()
                    self.write_rows(name, rows)

    def test_each_jsonl_record_must_be_an_object(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            for invalid in [None, [], 'text', 12, True]:
                with self.subTest(file=name, row=invalid):
                    self.write_rows(name, [invalid])
                    with self.assertRaisesRegex(ValueError, name + r':1: expected a JSON object'):
                        self.result()
            self.write_rows(name, rows)

    def test_ids_must_be_nonempty_strings(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            for invalid in [None, '', ' ', [], 1, True]:
                with self.subTest(file=name, id=invalid):
                    self.write_rows(name, [{**rows[0], 'id': invalid}])
                    with self.assertRaisesRegex(ValueError, name + r':1: id must be a nonempty string'):
                        self.result()
            self.write_rows(name, rows)

    def test_guesses_must_be_a_list_of_at_most_three_nonempty_strings(self):
        for invalid in ['Iulius', None, {}, 1, [1], [None], [True], [''], [' '],
                        ['one', 'two', 'three', 'four']]:
            with self.subTest(guesses=invalid):
                self.write_rows('answers.jsonl', [{**self.answers[0], 'guesses': invalid},
                                                   self.answers[1]])
                with self.assertRaisesRegex(ValueError, r'answers.jsonl:1: guesses must be'):
                    self.result()

    def test_recitation_must_be_a_string(self):
        for invalid in [None, [], {}, 1, True]:
            with self.subTest(recitation=invalid):
                self.write_rows('recall.jsonl', [{'id': 'P001', 'recitation': invalid}])
                with self.assertRaisesRegex(ValueError, r'recall.jsonl:1: recitation must be a string'):
                    self.result()

    def test_required_answer_fields_cannot_be_omitted(self):
        for name, rows in [('answers.jsonl', self.answers), ('recall.jsonl', self.recall)]:
            with self.subTest(file=name):
                self.write_rows(name, [{'id': rows[0]['id']}] + rows[1:])
                with self.assertRaisesRegex(ValueError, name + r':1: .* must be'):
                    self.result()
                self.write_rows(name, rows)

    def test_invalid_json_reports_file_and_physical_line_number(self):
        (self.run / 'answers.jsonl').write_text('\n{broken\n', encoding='utf-8')
        with self.assertRaisesRegex(ValueError, r'answers.jsonl:2: invalid JSON'):
            self.result()

    def test_metadata_must_be_an_object(self):
        for invalid in [None, [], 'text', 1]:
            with self.subTest(metadata=invalid):
                self.write_metadata(invalid)
                with self.assertRaisesRegex(ValueError, r'run.json: expected a JSON object'):
                    self.result()

    def test_required_metadata_must_be_nonempty_strings(self):
        for field in ['model', 'agent', 'operator', 'date']:
            for invalid in [None, '', ' ', 1, [], True]:
                with self.subTest(field=field, value=invalid):
                    self.write_metadata({**self.metadata, field: invalid})
                    with self.assertRaisesRegex(ValueError, r'run.json: .*' + field):
                        self.result()

    def test_metadata_cannot_override_scorer_identity_or_review_label(self):
        for field in ['run', 'label']:
            with self.subTest(field=field):
                self.write_metadata({**self.metadata, field: 'Verified elsewhere'})
                with self.assertRaisesRegex(ValueError, r'run.json: .* reserved'):
                    self.result()

    def cli(self, *args):
        return subprocess.run([sys.executable, '-I', str(self.pack / 'score.py'), *args],
                              capture_output=True, text=True)

    def prepare_cli(self):
        shutil.copy2(PACK / 'score.py', self.pack / 'score.py')
        (self.pack / 'tools').mkdir()
        shutil.copy2(PACK / 'tools' / 'epidoc.py', self.pack / 'tools' / 'epidoc.py')
        (self.pack / 'tasks').mkdir()
        for name, rows in [('tasks.jsonl', self.tasks.values()),
                           ('answers.jsonl', self.key.values()), ('probe.jsonl', self.probe)]:
            (self.pack / 'tasks' / name).write_text(
                ''.join(json.dumps(row) + '\n' for row in rows), encoding='utf-8')

    def test_cli_writes_valid_score_and_check_leaves_it_unchanged(self):
        self.prepare_cli()
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        path = self.run / 'score.json'
        saved = path.read_bytes()
        self.assertEqual(json.loads(saved)['top1'], 1)
        result = self.cli('--check')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(path.read_bytes(), saved)

    def test_cli_rejects_malformed_run_before_writing_score(self):
        self.prepare_cli()
        self.write_rows('recall.jsonl', self.recall + self.recall)
        result = self.cli('--check')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('recall.jsonl:2: duplicate id', result.stderr)
        self.assertFalse((self.run / 'score.json').exists())

    def test_cli_detects_stale_score_without_overwriting_it(self):
        self.prepare_cli()
        path = self.run / 'score.json'
        path.write_text('{}\n', encoding='utf-8')
        result = self.cli('--check')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('score.json is missing or out of date', result.stdout)
        self.assertEqual(path.read_text(encoding='utf-8'), '{}\n')


if __name__ == '__main__':
    unittest.main()
