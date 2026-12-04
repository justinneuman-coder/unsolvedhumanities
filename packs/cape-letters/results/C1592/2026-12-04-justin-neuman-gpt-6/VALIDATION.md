# Validation for C1592

Unverified AI draft. Validation is structural, not scholarly verification.

The repository's current scorer and helper files were preserved byte for byte, checked against their Git blob hashes. The compressed source queue matches d69b0e10879083a0a66b25cc0c87eac9799cd025; the batch manifest matches 5adb6a483dd886ca1c6da3944585845221c248c8.

The scorer ran in an isolated copy of the pack with the official queue and a link to this run. This allowed the standard score.py command to write this run's score.json without rewriting other runs. The subsequent score.py --check exited successfully with no stale-score message.

Scorer output:

```
C1592/2026-12-04-justin-neuman-gpt-6: 6 of 10 pages read into English, 14 people, 6 places, 23 transcription corrections.
```

- Complete coverage: ten scans accounted for, six read and four repeat, none missing.
- English: 1289 whitespace-separated words, including continuation markers.
- Four highlights quote this run's English exactly.
- All 23 correction anchors were checked as literal substrings of the source line cited.
- Every entity line reference falls within the corresponding source page.
- The scorer validates repeat targets and rejects repeat loops.
- All ten manuscript images were inspected. One further image, scan 0061, was inspected only for the opening continuation of the injury sentence.
- The 14 people statistic counts entity-array entries, including unnamed groups. It is neither fourteen named people nor a population count. The six newly drafted pages name no individual.

The full repository workflow also runs every pack's scorer, regression tests and the site build when the contribution is opened as a pull request. Its status is recorded by GitHub, separately from these local checks.

Neither a passing scorer nor the drafting model's image inspection establishes a correct translation. This run has no independent second-model or specialist review.

