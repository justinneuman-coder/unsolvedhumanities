#!/usr/bin/env python3
"""Validate pack integrity, or validate the structure of a draft batch."""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def load_queue():
    index = json.loads((ROOT / 'queue/batches.json').read_text(encoding='utf-8'))
    with gzip.open(ROOT / 'queue/items.jsonl.gz', 'rt', encoding='utf-8') as stream:
        items = [json.loads(line) for line in stream]
    return index, items


def validate_queue(index, items):
    ids = [item['id'] for item in items]
    batches = index['batches']
    if not ids or len(ids) != len(set(ids)) or index['item_count'] != len(ids):
        raise ValueError('Item IDs must be unique and match the declared total')
    batch_ids = [batch['id'] for batch in batches]
    if not batches or len(batch_ids) != len(set(batch_ids)):
        raise ValueError('Batch IDs must be unique')
    by_id = {item['id']: item for item in items}
    assigned = []
    for batch in batches:
        members = batch['item_ids']
        if not members or len(members) != batch['item_count']:
            raise ValueError(f"Incorrect size for {batch['id']}")
        if any(by_id.get(i, {}).get('group') != batch['group'] for i in members):
            raise ValueError(f"Unknown item or mismatched group in {batch['id']}")
        assigned.extend(members)
    if Counter(assigned) != Counter(ids):
        raise ValueError('Every item must be in exactly one batch')
    for item in items:
        if any(not isinstance(item.get(key), str) or not item[key].strip()
               for key in ('id', 'text', 'locator', 'source_url', 'license', 'english_coverage')):
            raise ValueError(f"Missing text or provenance for {item['id']}")


def validate_drafts(index, batch_id, path):
    batch = next((batch for batch in index['batches'] if batch['id'] == batch_id), None)
    if batch is None:
        raise ValueError(f'Unknown batch {batch_id}')
    drafts = json.loads(path.read_text(encoding='utf-8'))
    if not isinstance(drafts, list) or any(not isinstance(row, dict) for row in drafts):
        raise ValueError('Expected a JSON array of draft objects')
    if Counter(row.get('id') for row in drafts) != Counter(batch['item_ids']):
        raise ValueError('Draft IDs must match the batch exactly')
    for row in drafts:
        if row.get('status') != 'draft' or not isinstance(row.get('english'), str) or not row['english'].strip():
            raise ValueError(f"Missing English draft or draft status for {row['id']}")
        if not isinstance(row.get('notes'), list) or any(not isinstance(note, str) for note in row['notes']):
            raise ValueError(f"Expected a list of note strings for {row['id']}")
    return len(drafts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--batch')
    parser.add_argument('drafts', nargs='?', type=Path)
    args = parser.parse_args()
    if bool(args.batch) != bool(args.drafts):
        parser.error('Supply both --batch and the drafts JSON path')
    try:
        index, items = load_queue()
        validate_queue(index, items)
        if args.check:
            print(f"PASS: {len(items)} items across {len(index['batches'])} batches")
        else:
            count = validate_drafts(index, args.batch, args.drafts)
            print(f'PASS: {count} draft records. Translation quality requires a reader.')
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f'FAIL: {error}\n')


if __name__ == '__main__':
    main()
