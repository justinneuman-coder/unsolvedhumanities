# Validation of C1591

Unverified. Not yet reviewed by a reader of 17th-century Dutch.

The repository's unchanged score.py reports:

```text
C1591/2026-12-03-justin-neuman-gpt-6: 10 of 10 pages read into English, 30 people, 9 places, 70 transcription corrections.
```

score.py --check passes with the committed score.json. The people and places numbers count metadata entries, including unnamed groups; they are not counts of distinct individuals or locations. There are 2,288 words in the English page translations, excluding the surrounding reading notes, and three literal highlight quotations. All ten in-scope manuscript images were inspected. No page is classified as a repeat or blank.

audit_run.py also passes. It checks exact consecutive coverage of scans 0041-0050, unique identifiers, source URLs and UUIDs, original HTR snippets for every correction, source line bounds, date syntax, literal highlight quotations, image provenance and selected exact account arithmetic. Details are in validation.json and numerical-audit.json. Source images are identified by SHA-256 in image-checks.json; source.jsonl has SHA-256 d7bd4b98f63939f9e86d68cdc5370cf788ebc5e1c80fcf35d4f7ce5deb8f07c6.

The local preparation contains only this new result folder and a selected-batch copy of the queue index. The unchanged checker runs against the original full source queue. The repository's full workflow should also check the contribution against its complete batch index, rescore existing packs and build the site; no claim about that remote workflow is made in this file before it runs.

These checks validate provenance, coverage, internal consistency and file structure. They do not validate the accuracy of the English, establish a first translation, or constitute independent model or specialist review. Proposed corrections and interpretations remain open to revision.
