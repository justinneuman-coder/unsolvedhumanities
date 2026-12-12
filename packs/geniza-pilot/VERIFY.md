# Verification status

**Builder checks passed. No independent model check yet. No reader review yet.**

- `score.py --check` reports `PASS: 80 documents across 16 batches; 32 have a scholar's English held back for calibration.`
- `tools/build_queue.py` was run twice on the source files and produced byte-identical queue files.
- A dry run with placeholder text went through every step in a scratch copy: batch selection, lock, reveal, judgments and scoring. The scorer refused the run after its English was changed post-lock. The project's 38 scorer and intake tests still pass with this pack present, and `tools/intake.py` recognises a `geniza-pilot-<batch>.zip`.
- The pack was built by one AI (Claude). No second model has traced items back to the source yet. No person has read the selection.
- First volunteer run: G0011 with GPT-6 in Codex, 12 December 2026, not yet committed here. It led to METHOD version 1.1. Reader grading is pending.
