# Method

Locked on 28 November 2026, before the first run. Every change gets a new version number and an entry here.

## Task set v1

Built with `tools/build_tasks.py` (seed 2026) from a 3,000-tablet slice of the Oracc JSON export of `epsd2/admin/ur3`, exported 7 December 2022, CC0. The slice holds Puzrish-Dagan tablets, preferring the smallest files.

**Which tablets.** Administrative texts from Puzrish-Dagan, with 8 to 30 words, and fully intact: no sign missing, damaged, unknown or queried, no gap, every word glossed by ePSD2, every numeral readable. 977 tablets qualify. 100 are chosen at random with the seed.

**What the model sees.** The transliteration, line by line, with every word numbered. No CDLI number, so the tablet can't be looked up.

**The recall probe.** 25 of the 100, chosen at random with the seed, by CDLI number only. Answered before any task is shown. An item counts as recalled if the recitation contains half or more of the tablet's word forms.

## Scoring

Each numbered word's gloss is checked against ePSD2's lemmatization:

- **Numbers:** the gloss contains the value.
- **Names:** the gloss spells the same name, ignoring hyphens, accents, subscripts and doubled letters, at a similarity of 0.8 or more.
- **Words:** the gloss shares a content word with ePSD2's guide word or sense, after light stemming.

The headline is the share of all words matched, reported with numbers, names and words separately.

**The translation is not scored.** It is the deliverable, published as a draft for Assyriologists to judge.

## Limits

- **The word score is a floor.** A correct gloss in other words than ePSD2's is scored as a miss. "Received" for `i₃-dab₅` misses, because ePSD2 glosses the verb as "to seize, take, hold."
- **ePSD2's glosses are partly machine-assigned,** so some misses may be the gloss's error, not the model's.
- **Word glosses don't check the sentence.** A model can gloss every word right and still misread who gave what to whom. Only a reader of Sumerian can judge that.
- **Catalogue-number recall is a weak test** of contamination. These tablets are also in CDLI, which models may have read.
- **Puzrish-Dagan receipts are formulaic.** That makes them a fair first test and a poor guide to how a model handles letters, contracts or literature.
- **"Untranslated" means no English translation in this export.** Some tablets may be translated in print or elsewhere online.

## Changes

- **28 November 2026, after the first run:** added a first-gloss score, which counts only the text before the first comma of each gloss. The first run listed alternatives in 318 of 850 word glosses, and the locked method counts any of them. Both scores are published. The headline score is unchanged.
- **Planned for task set v2:** one meaning per word, a hyphen-tolerant matcher (so "cupbearer" matches "cup-bearer"), and a stronger recall test.
