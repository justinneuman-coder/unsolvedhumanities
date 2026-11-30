#!/usr/bin/env python3
"""Print one open batch as JSON. The pack stores no reservations."""
import argparse
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from score import load_queue


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group()
    choice.add_argument('--batch', help='Select a particular batch ID')
    choice.add_argument('--done', action='append', default=[], help='Skip a completed batch ID. Repeat as needed.')
    args = parser.parse_args()
    index, items = load_queue()
    by_id = {item['id']: item for item in items}
    batches = index['batches']
    known = {batch['id'] for batch in batches}
    requested = {args.batch} if args.batch else set(args.done)
    if requested - known:
        parser.error('Unknown batch ID: ' + ', '.join(sorted(requested - known)))
    for batch in batches:
        if batch['id'] in args.done or (args.batch and batch['id'] != args.batch):
            continue
        result = dict(batch, items=[by_id[i] for i in batch['item_ids']])
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return
    parser.exit(1, 'No open batch remains.\n')


if __name__ == '__main__':
    main()
