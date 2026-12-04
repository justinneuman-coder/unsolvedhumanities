"""Audit this draft's provenance, coverage, source references and account arithmetic.

No answer key is available. Passing does not establish translation accuracy.
"""
import hashlib
import json
import re
from fractions import Fraction as F
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(name):
    return json.loads((HERE / name).read_text(encoding='utf-8'))


def money(guilders, stuivers=0, penningen=0):
    return guilders * 20 * 16 + stuivers * 16 + penningen


def main():
    source = [json.loads(s) for s in (HERE / 'source.jsonl').read_text().splitlines() if s.strip()]
    rows = [json.loads(s) for s in (HERE / 'pages.jsonl').read_text().splitlines() if s.strip()]
    assert len(rows) == len(source) == 10
    wanted = [f'NL-HaNA_1.04.02_3999_{n:04d}' for n in range(41, 51)]
    assert [s['scan'] for s in source] == [r['scan'] for r in rows] == wanted
    assert len(set(wanted)) == len(rows)
    corrections = 0
    for row, src in zip(rows, source):
        assert row['status'] == 'read' and row['english'].strip()
        assert row['image_checked'] is True
        assert src['record'].startswith('https://www.nationaalarchief.nl/onderzoeken/archief/1.04.02/invnr/3999/file/')
        assert src['image'].startswith('https://service.archief.nl/api/file/v1/default/')
        assert src['record'].rsplit('/', 1)[1] == src['image'].rsplit('/', 1)[1]
        assert [x['n'] for x in src['lines']] == list(range(1, len(src['lines']) + 1))
        for key in ('people', 'places', 'dates', 'ships', 'corrections'):
            for entity in row[key]:
                assert 1 <= entity['line'] <= len(src['lines']), (row['scan'], key, entity)
        for correction in row['corrections']:
            assert correction['htr'] in src['lines'][correction['line'] - 1]['text']
            assert correction['reading'] != correction['htr']
            assert correction['confidence'] in {'high', 'medium', 'low'}
            corrections += 1
        for d in row['dates']:
            assert re.fullmatch(r'\d{4}(?:-\d{2}(?:-\d{2})?)?', d['normalized'])
        for repair in row.get('reading_order_notes', []):
            assert all(1 <= n <= len(src['lines']) for n in repair['source_lines'])
    for h in read('highlights.json'):
        row = next(r for r in rows if r['scan'] == h['scan'])
        assert h['quote'] and h['quote'] in row['english']
    assert len(read('highlights.json')) <= 3
    images = read('image-checks.json')
    assert [im['scan'] for im in images] == wanted
    for im, src in zip(images, source):
        assert im['url'] == src['image']
        assert re.fullmatch('[a-f0-9]{64}', im['sha256'])
        assert im['bytes'] > 0 and im['width'] > 0 and im['height'] > 0

    grain = {
        'wheat': ([F(240) + F(5, 8), F(18), F(65)], F(323) + F(5, 8)),
        'rye': ([F(76) + F(13, 16), F(5)], F(81) + F(13, 16)),
        'barley': ([F(113) + F(1, 2), F(6), F(115) + F(1, 2)], F(235)),
        'oats': ([F(20) + F(1, 2), F(2) + F(3, 4)], F(23) + F(1, 4)),
        'beans': ([F(7) + F(9, 16), F(1) + F(5, 16)], F(8) + F(7, 8)),
        'peas': ([F(1) + F(1, 8)], F(1) + F(1, 8)),
        'buckwheat': ([F(12) + F(11, 16)], F(12) + F(11, 16)),
    }
    grain_checks = []
    for name, (components, stated) in grain.items():
        computed = sum(components, F(0))
        assert computed == stated, name
        grain_checks.append({'commodity': name, 'components_mudden': [str(c) for c in components],
                             'computed_mudden': str(computed), 'stated_mudden': str(stated), 'matches': True})
    assert money(56455, 6, 4) - money(39992, 16, 2) == money(16462, 10, 2)
    assert money(216, 5, 8) + money(1291) + money(138) + money(814) == money(2459, 5, 8)
    assert money(7401, 18, 1) + money(318, 16, 0) == money(7720, 14, 1)
    assert money(17401, 18, 1) + money(318, 16, 0) != money(7720, 14, 1)
    assert 14 + 15 + 9 == 38
    assert '7401.18.1' in rows[-1]['english']
    assert '6127.17[?].13' in rows[-1]['english']
    assert '2459.5.8' in rows[5]['english']
    assert '13283.15.1' in rows[4]['english']
    assert '323 5/8' in rows[3]['english'] and '8 7/8' in rows[3]['english']
    numerical = {'label': 'Arithmetic checks on proposed image readings, not a translation accuracy score.',
                 'money_convention': 'For these checks: 20 stuivers per guilder and 16 penningen per stuiver; no modern-currency conversion.',
                 'grain': grain_checks,
                 'station_deficit': {'equation': '56455.6.4 - 39992.16.2 = 16462.10.2', 'matches': True},
                 'small_returns': {'equation': '216.5.8 + 1291.0.0 + 138.0.0 + 814.0.0 = 2459.5.8', 'matches': True},
                 'construction': {'equation': '7401.18.1 + 318.16.0 = 7720.14.1', 'matches': True,
                                  'htr_17401_fails': True},
                 'craftsmen': {'equation': '14 + 15 + 9 = 38', 'matches': True},
                 'unresolved': ['The overwritten middle component of 6127.17.13 is not determined by a subtotal.',
                                'No modern conversion of mudden, lasten, kan or half-aams is checked.',
                                'The approximate grand total in lasten is retained without imposing a conversion factor.',
                                'The separate 13283.15.1 ship expense is a visual reading, not independently reconciled to the station account.']}
    (HERE / 'numerical-audit.json').write_text(json.dumps(numerical, ensure_ascii=False, indent=2) + '\n')
    result = {'status': 'passed', 'pages': 10, 'repeats': 0, 'blanks': 0,
              'english_words': sum(len(r['english'].split()) for r in rows),
              'proposed_htr_corrections': corrections,
              'inspected_images': len(images),
              'source_jsonl_sha256': hashlib.sha256((HERE / 'source.jsonl').read_bytes()).hexdigest(),
              'checks': ['Exact consecutive source coverage and unique scans', 'Valid source links and UUID agreement',
                         'Source line bounds for entities, dates, corrections and reading-order notes',
                         'Exact original HTR snippets for every correction', 'Literal highlight quotations',
                         'Complete image provenance records', 'Seven exact grain subtotals',
                         'Three exact historical-money relations and the rejected HTR alternative',
                         'Explicit unresolved overwritten digit'],
              'limitation': 'Structural and arithmetic checks only. No answer key, independent model check or specialist review.'}
    (HERE / 'validation.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({k: v for k, v in result.items() if k not in {'checks', 'limitation'}}, ensure_ascii=False))


if __name__ == '__main__':
    main()
