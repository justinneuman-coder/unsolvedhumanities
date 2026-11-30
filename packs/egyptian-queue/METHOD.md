# Method: the Egyptian queue

## What this is
11,704 ancient Egyptian sentences in hieroglyphs, from the Thesaurus Linguae Aegyptiae (TLA) premium datasets: Earlier Egyptian (Old and Middle Egyptian, before about 1550 BCE; corpus v18) and Late Egyptian (corpus v19). Kept: every sentence with hieroglyphs, a German reference translation and at least three words. Shuffled with seed 2026, 25 per batch, 469 batches.

This is not first decipherment. Egyptologists have read and translated every sentence into German. What volunteers add is an English rendering for the public, and a measurement: because every sentence has an expert reference, we can see how well each AI reads Egyptian.

## How the check works
1. The AI translates blind, without the German.
2. `tools/reveal.py` fingerprints the English, then opens the German.
3. The AI grades each of its sentences against the German: same, close or different, with a note.
4. `score.py` refuses any run whose English changed after the reveal.

## What this can't tell you
- The grade is the AI's own judgment of its work. A second reader with a different AI can regrade it, and an Egyptologist's grade overrides both.
- The German is itself a scholarly translation, not the only possible one.
- The German references sit in this repository; a run's honesty rests on the operator's word and the fingerprint.
- "First English" is not claimed. Many of these texts are published in English somewhere.

## Source and license
Thesaurus Linguae Aegyptiae, Berlin-Brandenburg Academy of Sciences and Humanities and Saxon Academy of Sciences in Leipzig; datasets thesaurus-linguae-aegyptiae/tla-Earlier_Egyptian_original-v18-premium and tla-late_egyptian-v19-premium on Hugging Face; CC BY-SA 4.0. Contributions to this queue are released under CC BY-SA 4.0 as well.
