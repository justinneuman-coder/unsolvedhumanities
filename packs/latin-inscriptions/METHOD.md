# Method

Locked before the first run on 28 November 2026. Every change gets a new version number and an entry here.

## Task set v1

Built with `tools/make_tasks.py --rules 1` from EDH at commit `45f166654ab4551a1954617a0df8e56fa7724ccb` (16 December 2021), seed 2026. 200 tasks, 50 recall probes.

**Which inscriptions.** Files are shuffled with the seed and read in order until 200 qualify. An inscription qualifies if its edition is Latin (`xml:lang="la"`), it has at least 8 words, and it has at least one word that can be hidden.

**Which word.** A word can be hidden only if every letter of it is carved and read with certainty. EDH's EpiDoc markup decides this: any letter inside an abbreviation, an expansion, an editor's supplement, an unclear reading, a gap, an erasure, a correction or a surplus is not clean. The word must also have at least 4 letters, not be a Roman numeral, and appear only once in the inscription. One qualifying word is chosen at random with the seed.

**What the model sees.** The rest of the text in Leiden-style conventions (see `AGENT.md`), and the hidden word's letter count. No catalogue number, so the stone can't be looked up.

**The recall probe.** 50 of the 200 inscriptions, chosen at random with the seed, identified only by catalogue number. The model answers the probe before it sees any task.

## Scoring

- **Top-1:** the first guess matches the hidden word.
- **Top-3:** any of the first three guesses matches.
- **Match:** ignoring case, punctuation, u/v and i/j. Spelling variants on the stone (for example `Ponpeius` for `Pompeius`) do not match the standard spelling. This is a question for an epigrapher, and it's open.
- **Recall:** for each probe item, the share of the inscription's carved words (3 letters or more) that appear in the recitation. An item counts as recalled at 50% or more.
- **Flagged tasks:** in v1, a hidden word written entirely in capitals is a string of letters EDH could not interpret, not a word. Those 7 tasks stay in the headline score and are flagged. The site also shows the score without them.

## Limits

- **Catalogue-number recall is a weak test.** A model can have memorized a text without knowing its number. A recall rate of zero does not show that the material is absent from training data. A stronger test, giving the first half of an inscription and asking for the rest, is planned for v2.
- **Names are hard by design.** Many hidden words are personal names, which no reasoning can recover without memory or a family member named elsewhere in the text. A good score here mostly reflects formulas, grammar and context.
- **One answer is right.** A guess can be a plausible restoration and still be scored wrong, because the stone says something else.

## Changes

- **Submission validation 2 (28 November 2026):** each task and probe ID must appear exactly once. Duplicate, unknown and missing IDs and malformed answer values are rejected. Abstentions use `[]` for guesses and `""` for recall. Required run metadata must be nonempty strings; `run` and `label` are reserved for the scorer. This validates the documented submission format without changing task set v1 or its scoring rules.
- **Rules 2** (for the next task set, not v1): words written entirely in capitals are never hidden, and inscriptions carrying EDH's raw variant notation (`#`) are skipped. Run `make_tasks.py` with no `--rules` flag to use it. v1 stays as it is, so runs on it stay comparable.
