# Method

Locked on 28 November 2026, before the first run. Every change gets a new version number and an entry here.

## Task set v1

Built with `tools/build_tasks.py` (seed 2026) from the Oracc JSON export of `epsd2/admin/ur3`, exported 7 December 2022, CC0: every text the catalogue lists as a Letter or Legal.

**Which texts.** Letters and legal texts with 8 to 60 words, fully intact: no sign missing, damaged, unknown or queried, no gap, every word glossed by ePSD2, every numeral readable. 126 qualify. 40 letters and 20 legal texts are chosen at random with the seed.

**What the model sees.** The transliteration, line by line, every word numbered. No CDLI number.

**The recall probe.** 15 of the 60, by CDLI number only, answered before any task is shown. Recalled at half or more of the word forms.

## Scoring

Each numbered word's gloss is checked against ePSD2's lemmatization, as in the receipts pack, with two changes learned from it:

- **One meaning per word.** Only the text before the first comma or semicolon is scored.
- **Hyphens.** A hyphenated dictionary word also matches written solid ("cup-bearer" and "cupbearer").

Numbers must contain the value. Names must spell the same name (similarity 0.8 or more, ignoring hyphens, accents and subscripts). Other words must share a content word with ePSD2's guide word or sense, after light stemming.

**The translation is not scored.** It is the deliverable, published as a draft.

## Limits

- **The word score is a floor.** A correct meaning in other words than ePSD2's scores as a miss.
- **ePSD2's glosses are partly machine-assigned,** and the receipts run found at least one inconsistency in them.
- **Word readings don't check the sentence.** In letters and lawsuits, who did what to whom is the whole point, and only a reader of Sumerian can check it.
- **Intact texts are a biased sample.** Short, well-preserved texts are easier than the corpus as a whole.
- **Catalogue-number recall is a weak test** of contamination.

## Changes

- **Planned for task set v2:** take "and" and "be" off the stopword list. The first run lost 16 correct readings to it (see FAILURES.md).
