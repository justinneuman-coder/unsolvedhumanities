# Local validation, 3 December 2026

These are unverified translations. The checks below establish submission structure and internal consistency, not accuracy of the Dutch reading or English translation.

- `python3 -I score.py`: passed for all three new runs.
- `python3 -I score.py --check`: passed for all three new runs.
- Additional local audit: 30 unique scan identifiers in the selected source order; 28 read entries with English and two repeat entries with empty English and valid targets.
- Entity, date and correction line numbers checked against the selected HTR records.
- Normalized dates checked for valid ISO year/month/day values at the stated precision.
- Proposed correction snippets checked against the corresponding HTR lines; three cross-line/snippet citations were tightened before final rescoring.
- Nine highlight quotations checked as exact substrings of their page translations.
- Nineteen in-scope image-check records match the per-page image flags. Contextual image 0073 is recorded separately.
- Translation field count: 5,891 whitespace-separated tokens, including bracketed reading apparatus. This is a size count, not measured output-token usage.

Official summary:

| Batch | Scans | Read | Repeats | People entries | Place entries | Proposed corrections |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| C1588 | 10 | 8 | 2 | 10 | 22 | 9 |
| C1589 | 10 | 10 | 0 | 18 | 30 | 18 |
| C1590 | 10 | 10 | 0 | 21 | 22 | 25 |
| Total | 30 | 28 | 2 | 49 | 74 | 52 |

People and place totals are metadata entries, including unnamed groups and repeated mentions; they are not counts of distinct people or places. Local validation used the repository's unchanged Cape checker and queue tools in a minimal pack checkout. Full-repository scoring and site build are left to the existing pull-request workflow. No specialist accuracy score or independent model evaluation is claimed.
