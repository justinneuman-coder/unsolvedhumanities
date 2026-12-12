# Method: the Geniza pilot

Version 2.0, 12 December 2026. Changes are versioned here.

- 1.0, 11 December 2026. Locked before any run.
- 1.1, 12 December 2026, after the first run (G0011). The first agent reported its score and said nothing about what the documents contain. A finished run must now carry a one-line summary of every document and one to five highlights, and the scorer refuses a judged run without them. Translation, lock and grading rules are unchanged.
- 1.2, 12 December 2026, after the second run (G0003). The agent's highlight was a document a scholar had already translated, and the person wasn't told. The report now tags every document as already in English or not, and leads with the untranslated ones. Reporting only; nothing else changed.
- 2.0, 12 December 2026, after four runs. Each run now also makes a structured record of every document (people, places, dates, sums, goods, topics), locked with the English. The scorer checks the record against the run's own English and against the places Princeton's scholars linked to the document. The 80 documents, the batches, and the translation and grading rules are unchanged. The four method 1 runs stay valid and are marked as having no records.

## What this is

80 documents from the Princeton Geniza Project (PGP) datasets, version 1.3, in 16 batches of five. `tools/build_queue.py` rebuilds the queue byte for byte from the source commit in SOURCE_MANIFEST.json.

A document is in the pool when all of these hold:

1. Its type is Letter or Legal document.
2. The PGP holds exactly one digital edition (transcription) of it, and that edition's source is listed as unpublished: work done for the PGP, or S. D. Goitein's unpublished editions, which the Princeton Geniza Lab curates.
3. The transcription is 400 to 3,000 characters long.
4. It has a catalogue description.

Each pooled document then falls into one of two arms.

- **Open** (2,507 in the pool, 48 in the pilot). No translation is recorded for it in the PGP in any language: `has_translation` is no, and no scholarly source is linked to it as a translation.
- **Calibration** (35 in the pool, 32 in the pilot). The PGP holds exactly one translation of it, in English, from an unpublished source.

Both pools were shuffled with seed 2026. Each batch has two calibration documents and three open ones, in shuffled order. The files the agent sees do not say which is which.

## How the check works

There is no answer key for an untranslated document. The pilot uses three partial checks instead.

1. **Blind, then locked.** The agent translates all five without descriptions or references. `tools/reveal.py` fingerprints the English before anything is opened, and `score.py` refuses a run whose English changed afterwards.
2. **Calibration beside the open work.** Two of the five have a scholar's English. The agent compares, grades same, close or different, and lists each difference with its kind and a word-for-word quote of its own draft. Because the agent could not tell which documents would be checked, its calibration grade says something about the other three.
3. **Description fit.** Every document has a scholar's catalogue description: what kind of document, who to whom, about what. After the lock the agent says whether its English fits, partly fits or conflicts with that description. This applies to all five, including the three with no translation.

4. **The record, checked by code.** Before the lock the agent also writes a record of each document: who, where, when, how much, what goods, what topics. The scorer does two things with it, and no model is involved in either. It refuses any name or place in the record that does not appear word for word in the run's own English, so the record can't drift from the draft. And for the documents where the Princeton catalogue lists places (43 of the 80), it counts how many of those places the record found. Spelling is compared without diacritics or a leading al-, with a short list of alternative names in `score.py`.

A fifth check is planned and not built: a second reader with a different model, as in the Sumerian and Egyptian queues.

## What this can't tell you

- Every grade is the AI's own judgment of its own work. Only a reader of Judaeo-Arabic can say a draft is right.
- The place count is recall only, on about half the documents, and place names are the easy part. It shows whether a draft is about the right part of the world. It says nothing on who owed whom.
- The Princeton dataset does not publish which people are linked to which document, so names are not yet checked against the catalogue.
- A description is a few sentences. A draft can fit it and still be wrong in every detail the description leaves out.
- The scholars' English is one reading. Some differences will be the scholar's choice, or a revised reading of the letters.
- The calibration documents are on the PGP website, so a model may have seen them. The pilot does not yet measure recall separately.
- This starts from scholars' transcriptions. It does not test reading the handwriting.
- "First English" is not claimed for any document. The open arm means only that the PGP records no translation. A translation may exist in print that the PGP has not linked.
- The key sits in this repository. A run's honesty rests on the operator's word and the fingerprint.

## What the records are for

The drafts are for reading. The records are for the pile: searching across thousands of documents for a name, a commodity or a topic, pulling every price for indigo, and handing a scholar a short list of documents worth an hour of her time. Topics come from a fixed list so they can be counted.

## Why these choices

- **Letters and legal documents** are where people speak in something near their own voice, and they are the two largest transcribed types.
- **Unpublished sources only** keeps the pilot to text the Princeton Geniza Lab itself produced or curates, and away from transcriptions and translations typed in from printed books, whose publishers may hold rights of their own.
- **400 to 3,000 characters** keeps each document small enough to finish and long enough to say something.

## Source and licence

Princeton Geniza Project datasets, CC BY-NC 4.0. See LICENSE.md. Drafts made from this text are shared under the same licence.
