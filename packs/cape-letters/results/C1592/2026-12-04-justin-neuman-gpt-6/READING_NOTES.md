# Cape letters C1592: reading notes

Unverified AI drafts, made on 4 December 2026 for Justin Neuman using OpenAI GPT-6 in Codex. No specialist or independent second model has reviewed this run. The exact model identifier is unavailable.

## Scope and provenance

Nationaal Archief, VOC archive 1.04.02, inventory 3999, scans 0051–0060. These continue the letter closed at the Cape on 19 April 1665. The closing date comes from source scan 0073, preserved as context-0073.json from the preceding run; that image was not newly inspected in this run.

The source is GLOBALISE's machine transcription, CC0, and the Nationaal Archief's public-domain manuscript images. Dataset: https://doi.org/10.34894/50ZYWS. The queue was selected with the repository's unchanged next_batch.py C1592. The local compressed queue was checked with git hash-object and matches repository blob d69b0e10879083a0a66b25cc0c87eac9799cd025. The batch manifest and scoring modules were read from repository commit c87b4ddedb23ee9df60efdf24f4935eeec98ec9d. source.jsonl is the unchanged next_batch.py output.

All ten batch images were inspected. Six scans contain new manuscript pages; four are overlapping photographs. 0052 and 0054 repeat the page already drafted under 0050 in C1591; 0053 and 0055 repeat 0051. They have empty English and direct repeat targets, avoiding a repeat-of-repeat chain. Their photographs have distinct file hashes; the repeat determination is based on the manuscript page, not identical bytes. The consecutive new-page reading order is 0051, 0056, 0057, 0058, 0059, 0060.

No published edition or earlier historical English translation was consulted. The earlier project run's source and draft were consulted for the page join and repeat bookkeeping. This is a continuation by the same model family, not a blind or independent review. No claim to first English, discovery or scholarly verification is made.

## Readings that matter

- **0051, lines 8–9:** 7=en 9ber A° 1663 is 7 November 1663. The November deadline later on this page is understood as November 1665 because the writers say within the two years. It is not a promise to finish two years after the letter.
- **0051 and 0056:** The future stone enclosure is conditional on directors' approval. The three-year estimate and additional 200 soldiers are a proposal. Neither is a report of completed construction or a garrison census.
- **0056, line 1:** The image reads des neen, otherwise, where HTR has des neek. This is the alternative of sending workmen onward if no further building work is authorized.
- **0057, lines 26–29:** The image reads arme Suckelaers. Most importantly, the interlinear niet recorded as source line 27 belongs after die in line 28: die niet veel te goet en hebben. The affected workers have little pay standing to their credit. Reading the interlinear word in the HTR's flat order would obscure or reverse the meaning.
- **0057, line 22:** verhogingh is an increase, not the HTR's versogingh. The clothing grant is annual; the alternative food-allowance increase is monthly. Both are requested, not already granted.
- **0057:** meer als eens soo veel is rendered more than twice as much. This remains an AI interpretation of period usage, not an independently established rate. Dry-leather shoes closely retains the material phrase without assigning a modern shoe type. Pije is rendered coarse woollen. Slavigen is grinding labour in this passage about paid soldiers; it is not evidence that these men were legally enslaved.
- **0058, line 18:** met den Eersten, as soon as possible, is clear in the image. HTR's niet den Eersten would introduce a false negative.
- **0058, line 20:** Wij, not the HTR's Sij, begins the shed paragraph. This matters to who reports having the shed built. The craftsmen get temporary space in the hospital before their old shed becomes a bazaar.
- **0058, line 15:** bosheuvel is a tentative reading and remains marked [?]. No precise modern location or named redoubt is assigned.
- **0059, line 12:** oven is a kiln in this pottery context; HTR has over. The two potters are unnamed and the page does not identify their ship.
- **0059, lines 15–23:** The completed watermill is dismantled in storage; installation and trial are still future. The weak horses are the problem with the alternative horse mill. The text does not report an operating watermill or its output.
- **0060:** The fishermen's boats carry goods which the officials characterize as smuggling. The officials propose a guardhouse and say they will find time for it; the traders' own explanations are absent.
- **0060, line 13:** The colonial collective name hottentoosen is retained in English with an explanation of whose term it is. No individual Indigenous trading partners are named.
- **0060, lines 26–27:** 12 and handen are checked against the image. The people have wounds to heads and hands from bursting barrels. The page does not individually name them or expressly call them soldiers.

## The sentence beyond the batch

The last sentence breaks after five. To avoid guessing what happened to them, next_batch.py C1593 was run and only its first page was read as context. Source scan 0061, lines 2–3, says:

> getelt werden, die daer mede hare duijmen / verloren hebben

The continuation means counted among them who thereby lost their thumbs. The first two manuscript text lines were checked against the image at https://service.archief.nl/api/file/v1/default/730fd031-0998-4833-90f1-31f47df54270. The context is saved separately in context-0061.json. It is not incorporated as an extra translated page or included in the batch's page count. Neither these pages nor the continuation report deaths in this injury passage. Five is a subset of twelve.

## Numbers and relationships checked

| Source | Quantity | Interpretation retained |
| --- | --- | --- |
| 0051:3–5 | 4 or 5; 1, 2 or 3 months | Workers temporarily reassigned; duration of reassignment |
| 0051:8–9 | 7 November 1663 | Date the outerwork's first stone was laid |
| 0051:17 | about 5000 guilders | Further estimated materials cost, not total cost |
| 0056:9 | 9–10 feet; a heavy shilling | Length and price of each palisade stake |
| 0056:13–19 | 3 years; another 200 soldiers; 4 places | Conditional construction plan |
| 0057:19–23 | 1 coat, 1 pair of stockings, 2 pairs of shoes | Proposed annual grant per man; alternative is monthly allowance increase |
| 0058:7 | 3–4 hours each night | Sentry duty after daytime labour |
| 0058:14 | smaller half | Workforce allocation, not an exact headcount |
| 0058:20 | 100 by 18 feet | Shed dimensions, with no modern unit conversion |
| 0059:10 | 2 | Potters taken ashore |
| 0060:11–12 | 25; 7 | Combined whole-and-half tusk count; horn count |
| 0060:18–21 | 97; 60 | Returned barrels; requested replacement guns |
| 0060:25–27; 0061:2–3 | 2 years; 12; 5 | Injury interval; people wounded; subset who lost thumbs |

No modern currency or length conversion is attempted. Entity arrays count mentions or groups, not unique individual human beings. No named individual occurs in these six newly drafted pages. Catchwords, manuscript page numbers and obvious isolated HTR marks are not translated as additional prose.

## Validation limits

The official scorer checks coverage and file structure, valid scan IDs and repeat targets, and whether highlight quotations occur in the run's own English. It cannot establish the truth of any Dutch reading or English rendering. image-checks.json records what was inspected; it is an audit trail from the drafting model, not a specialist's endorsement. Remaining lexical and place-name uncertainty stays visible in the draft and these notes.
