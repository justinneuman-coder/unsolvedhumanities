# Cape letters, 19 April 1665: reading notes

Unverified machine translations. Not yet reviewed by a reader of 17th-century Dutch.

## Scope and attribution

Justin Neuman asked Codex to work on the 1665 Cape letters and post the results to Unsolved Humanities. These runs deliberately select three consecutive batches, C1588, C1589 and C1590, in inventory 3999, rather than a random assignment. They cover scans 0011–0040: 28 translated entries and two visually confirmed repeat views (0016 repeats 0014; 0017 repeats 0015). They are the opening portion of a longer letter, not a complete translation of that letter.

The closing date on contextual scan 0073 reads 19 April 1665. Consequently “last year” in this letter is normalized to 1664. The signature area names Z. Wagenaer, Abraham Abbema and Hend. Lacus; these are contextual readings, not additions to the per-page entity indices for 0011–0040. The selected contextual source record is preserved in context-0073.json. No other page in that contextual batch was translated for submission.

Model: OpenAI GPT-6 (Codex). Exact model identifier unavailable. Operator credit identifies the person who requested the work, not a human translator or verifier. This is one model's draft and checking pass, without independent model testing or specialist review.

## Method and provenance

The starting text is the GLOBALISE machine transcription, VOC transcriptions v2, DOI 10.34894/50ZYWS, released CC0. Images are Nationaal Archief, archive 1.04.02, inventory 3999, public domain according to the queue's source record. Each run preserves its selected input in source.jsonl, including archive and direct image links and numbered HTR lines. The repository queue was accessed through tools/next_batch.py; no published English translation or edition was consulted.

Nineteen within-scope scan images were inspected, including the two repeat views: 0014, 0015, 0016, 0017, 0021, 0022, 0026, 0027 and 0030–0040. Contextual image 0073 was inspected separately. This is selective manuscript comparison, not an image reading of every submitted page. Other entries are explicitly labelled HTR-only. The image-checks.json files record the exact scope, source links and SHA-256 checksums of the downloaded images.

Per-page notes explain uncertain names, broken syntax, marginal headings and reading-order repairs. Corrections are hypotheses with confidence and basis; “high” means high confidence in this draft's local reading, not expert certification. HTR-only corrections inferred from syntax or recurrence remain distinguished from visual readings.

## Consequential manuscript readings

- 0015, lines 3 and 10: both dates are 29 September, not the HTR's 24 September. Repeat view 0017 confirms them.
- 0021, line 14: “2 a 3 dagen” means two or three days, not twenty-three.
- 0027, line 18: “maenden” is cancelled and “dagen” inserted above. The interruption is three or four days. This is separate from the five-month exploration estimate at the top of the page.
- 0031, lines 14–15: the supply list requests six horses, not six “strong” horses. The superscript counting abbreviation merits further review.
- 0037, lines 17–18: “uijr weegs” measures journey time. The vineyard is more than two and a half hours' journey away, rather than two and a half miles.
- 0037, lines 23–24: “bouw” is inserted above a cancelled ending in the grain-cultivation word. The English follows the final reading rather than the HTR order.

## Findings and limits

Scans 0014–0015 describe an unsuccessful slave-trading voyage to Madagascar. The stated limit on the ruler's authority concerns his leading men, who threatened to defect to his enemies, not a statement that enslaved people themselves could freely consent to sale. The separate assertion that one person “surrendered himself voluntarily” is the Company's assertion and cannot establish his wishes or circumstances independently.

Scans 0021–0022 relay an English captain's account: 335 people purchased jointly, 135 aboard his own ship and another 200 with his absent brother. They do not establish that 335 arrived at the Cape, survived, or reached Barbados. The £50 sterling / 500 guilders equivalence belongs to the letter. No completed purchase at that price is reported. The Dutch officials' contemplated seizure is counterfactual.

Scan 0019 says Blancq's submitted report and daily journal accompanied this letter among the loose papers. This is a lead for the latest voyage in 1664. No enclosure has been located here, and it is not identification of the earlier Madagascar report mentioned in a separate 1664 letter.

Scans 0033–0036 record alleged violence, detention, livestock payments and a proposed punishment through the officials' hostile account. English preserves their derogatory characterizations while the notes identify the speaker. Neither guilt nor a punishment actually carried out is inferred beyond what the text states.

Scan 0038 says replicas of pears were carved and painted at their original size and colour and sent with the papers. It does not say fresh pears were sent. The same page describes lack of olive-oil knowledge and requests instruction.

Scans 0039–0040 make the officials' argument for enslaved labour by complaining of hired workers' pay, food demands and ability to leave. This is a documented employer argument, not an endorsed account of economic necessity. The farmers' collective debt exceeds 18,000 guilders; it is not an individual debt.

## Outstanding readings for a specialist

- Ruler's name on 0014, provisionally Fillo Hoviva.
- Elliptical losses/wages clause and “naveth” on 0015.
- Nautical “werpen” on 0018, tentatively kedging.
- Armament expression “over als onder geweer” on 0024.
- Light-cargo wording and the unresolved word transcribed “advoicture” on 0030; “promptly [?]” remains provisional English.
- First community name on 0032; guardhouse name on 0033.
- Exact historical scope of “Duitsche” in the labour passage on 0039.
- HTR-only entries retain a greater risk of unrecognized transcription errors.

Historical lasts, leggers, pounds and miles are not converted to modern units. Named people, unnamed groups and communities all appear in the people arrays when useful; the checker's “people” totals count entries, not distinct individuals. Repeated ship or place mentions are likewise not unique counts.

## Validation

The repository's score.py and score.py --check validate coverage and score-file consistency. They have no answer key and do not measure translation accuracy. An additional local audit checks scan uniqueness, exact source coverage, repeat targets, dated values, index line bounds, correction labels and exact highlight quotations. Results are recorded in VALIDATION.md after the checks run.
