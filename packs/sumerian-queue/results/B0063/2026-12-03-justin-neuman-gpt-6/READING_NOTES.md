# B0063: twenty-five Sumerian letters from Girsu

Unverified. Not yet reviewed by an Assyriologist.

This contribution supplies new English drafts of twenty-five already published Sumerian letters in the Unsolved Humanities work queue. The queue labels them Letter, Girsu, Ur III. It records no English on Oracc; this is not a claim that English exists nowhere else. Most have published TCS 1 designations. No published translation or edition was consulted for this run.

Start with [TRANSLATIONS.md](TRANSLATIONS.md). It puts each English draft beside the supplied transliteration and the source identifiers. These are readings of scholars' transliterations, not fresh readings of clay or photographs. Individual source dates are unset, so no exact date is assigned to a letter.

## What stands out

- B0063-22 / P145641: “Tell Bazi: Do not restrain Ur-Nanshe, a worker of Lu-Narua, with a rope to the nose.” The term for the worker's status is not more precisely understood. The sentence prohibits restraint; it does not establish that someone had already done it.
- B0063-20 / P111099: “Tell Nabasa: Do not detain Dada's spouse over flour for rations which is not [owed?] on their account.” The accounting relationship is uncertain. This is not evidence of starvation, a debt already cancelled, or a detention already carried out.
- B0063-09 / P340613: seed barley is to be given to Lugal-irida, and the recipient of the letter must obtain Ur-Mes's sealed receipt. The document is part of the requested transaction. The field name remains uncertain.

Other small human details include Lugal-saga's spouse being the subject of a release instruction (10), a messenger carrying an oil allocation (08), a request for twenty-six large pieces of timber (23), and a letter with a royal oath, the priestly name Geme-Lamma and a named scribe (24). The oath's first-person grammar is unresolved and is not used to construct a biography.

These letters record instructions, requests and prohibitions. They rarely tell us what happened afterward. Dam is translated spouse without silently assigning gender. No person is labelled enslaved merely because the text speaks of giving or restraining them.

## First reading and editorial revision

B0063 was deliberately selected from batch genre/place metadata because it contains letters from Girsu. The named selector and checker dependencies were read to prepare the run. Only the selected tasks were exposed to the reading model before its first answers were frozen. The dictionary-bearing source queue was processed by the selector, not opened by the model before that freeze.

The unchanged Python score.py then reported:

```text
B0063/2026-12-03-justin-neuman-gpt-6: 25/25 drafts, 216/267 word readings match the dictionary (81%).
```

The exact match rate is 80.9%. Both overall and first-gloss scores are 216/267. All fourteen numerical tokens match. Names match 63/71 and other words 139/182. These are word-gloss checks, not an English translation accuracy score.

Fourteen English drafts were revised after the first check. Every scored gloss remains the first answer, so feedback has not inflated the reported word score. The five original checkpoint files survive unchanged: tasks.jsonl at the run root, and answers.jsonl, draft-notes.json, highlights.json and run.json under blind/. Their SHA-256 values match those recorded before scoring. The complete original score is also in blind/.

editorial-changes.json gives every revised English passage, its initial version and its reason. Important corrections include worker rather than the tentative adopted child on 22; the detention sense of du3 on several letters; withdrawal of an unsupported labour-levy interpretation on 13; reading a-tu-a as a doorkeeper rather than a person Atua on 12; and withdrawal of Bursag as a personal name on 25. Some passages remain unclear after these corrections.

## What still needs a specialist

The hardest readings are the occupational sequence on 06, the relationship in dumu um-mi-a on 07, the phrase involving ki-mu and šu su-su on 11, the assessment/doorkeeper clause on 12, the raised-arm expression on 13, the final action on 15, the pronouns and possession clause on 17, the container clause on 19, the accounting inference on 20, the offering/institution clause on 21, and the oath/first-person construction on 24.

The repeated na-mi-gur-re closing is provisionally rendered do not turn him back or do not turn the request back. That idiomatic interpretation is not settled by matching the dictionary lemma return.

A seal legend accompanies 05. The royal titulary and the officials in that legend are separated from the flour-delivery instruction. It does not mean that the king personally ordered that delivery.

## Source and rights

Source queue: Oracc ePSD2/admin/ur3 JSON export, timestamp 2022-12-07, as prepared for Unsolved Humanities on 29 November 2026. Queue metadata states CC0. Each task has its Oracc P identifier; publication designations, museum numbers and source links come from the queue's post-score metadata. No outside catalogue was searched.

Repository source: packs/sumerian-queue/queue/source.jsonl.gz, main at commit 937a1b176b46e094049f1737f20ab43eaadad0b5. Git blob SHA-1: b0b8c4aafc63469c0988828fd6becb13bd752792. SHA-256: 8f5f70f96ccb717d094af23bf404edf7ae2f62a1a78c1318f89bf229b5679e6e. Compressed size: 2,548,684 bytes. The recovered copy matched the original checksum; its gzip CRC32 also passed. These identify the prepared queue, not a photograph or a publisher's original archive.

The local workspace became unavailable during final packaging. The selected inputs and all five original checkpoint files were reconstructed from the in-session records and verified byte-for-byte against their pre-score hashes before submission. BLIND_CHECKPOINT.json records those hashes. Final English revisions are explicitly post-check work.

Credit: Oracc/ePSD2 and the scholars responsible for the published transliterations; Unsolved Humanities for source preparation. Draft and notes by OpenAI GPT-6 in Codex, requested by Justin Neuman, 3 December 2026. The exact model identifier is unavailable. Justin's operator credit identifies the requester, not a human translator or verifier.

Contributed English and notes follow the repository's CC BY 4.0 terms for text. Source transcriptions retain CC0. No tablet photograph is reproduced.

## Checking the contribution

From packs/sumerian-queue, run the unchanged score.py --check. This verifies that score.json agrees with the complete repository queue and its checker. verification.json also records source coverage, original checksums, unchanged glosses and literal highlight quotations. The repository workflow rescores every pack and checks that the site builds.

See REFERENCE_FLAGS.md for limitations in the reference and matching procedure. The raw score is retained without a manually adjusted percentage. No independent model or Assyriologist has reviewed these drafts.
