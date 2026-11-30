# CDLI cross-check of the Sumerian queue (made 2026-11-30)

## Bottom line

Of the 12,881 tablets in our queue, 509 already have English translation lines in CDLI's bulk dump, 11,520 are in the dump with no translation in any language, 1 has German only, and 851 are not in the transliteration dump at all (so nothing can be said about them from this data). The dump is frozen at August 2022, so every count below describes CDLI as of then, not as of today.

## Source data

- Repo: https://github.com/cdli-gh/data, branch master, HEAD commit `d66b12b065af39a57d640576b4c7e098db5dac7f` (committed 2023-10-11, a README-only change).
- The two data files are git-LFS objects. Git history shows:
  - `cdliatf_unblocked.atf` last changed in commit `8bb6a31b1d95dd1160cc35ee018ceb7841c8bb07`, "Daily update of catalogue and text data 20220820" (86,897,831 bytes, sha256 `2896ec253767fa07fcaa5424af6fc25d6a047dc30b99c95f99d57ce75384d836`).
  - `cdli_cat.csv` last changed in commit `f90ba9d295c1266bde300c0ea8ea4442a8158d3d`, "Daily update of catalogue and text data 20220822" (154,768,722 bytes, sha256 `2e3232f75325b61c4d1e788d4d8c074c6230a947aed422110f9f35a6e353d09c`).
- The repo README says "Last update was August 2022." The latest `date_updated` value in the catalogue is 2022-08-21.
- How it was fetched: `git clone --depth 1` worked, but `git lfs pull` was refused by the session's git proxy. Both files were downloaded instead from `https://media.githubusercontent.com/media/cdli-gh/data/master/<file>`, and their sha256 sums match the LFS pointers in the repo exactly.

## Method

1. Parsed the ATF file: each `&P######` line opens a text; within it, counted `#tr.<lang>` lines per language and counted text lines (lines beginning with a line label such as `1.` or `3'.`). 135,197 distinct P-numbers were found. 52 P-numbers occur more than once in the file; their occurrences were merged. 5 header lines are malformed (e.g. `&P5196323=`) and were skipped.
2. Parsed `cdli_cat.csv` with a CSV reader (353,283 rows, all with a numeric `id_text`), keyed as `P` + six-digit `id_text`.
3. Joined both to the queue by `pid`.

Scripts: `/home/claude/cdli-check/scripts/parse.py`, `analyze.py`, `a2.py`.

## Exact counts (queue)

| Measure | Count |
|---|---|
| Queue tablets (all pids unique) | 12,881 |
| Found in CDLI catalogue | 12,881 |
| Found in CDLI ATF dump | 12,030 |
| Not found in CDLI ATF dump | 851 |
| With any `#tr.` line in any language | 510 |
| With English (`#tr.en`) | 509 |
| With German (`#tr.de`) | 3 (P122636 German only; P131532 and P457763 also have English) |
| With French (`#tr.fr`) | 1 (P103956, also English) |
| With `#tr.dk` (Danish text) | 1 (P103956, same tablet) |
| With `#tr.ts` | 2 (P455701, P455712, both seal composites, both also English) |
| In ATF with no translation in any language | 11,520 |

English tablets by genre: Administrative 496, Royal Inscription 10, Letter 2, Legal 1.
English tablets by provenience (top five): Girsu 151, Puzriš-Dagan 138, Umma 117, Ur 29, Nippur 20.

Completeness of the 509 English translations (English lines divided by text lines): 452 at 90% or more, 53 between 50% and 90%, 4 below 50%. The 4 below 50% are all seal composites: P458685 (4 of 9), P458636 (4 of 9), P458681 (4 of 9), P458783 (1 of 7).

The 851 not in the ATF dump: 749 Administrative, 64 unknown genre, 37 Royal Inscription, 1 Letter. By provenience: Umma 582, Puzriš-Dagan 73, Ešnunna 64, Ur 43, Girsu 35, Irisagrig 25, Adab 14, Nippur 12, other 3. 652 of them have designations starting "NBC" (Yale). All 851 do have catalogue rows.

Catalogue publication fields for the queue: `primary_publication` is non-empty for all 12,881; 1,163 of those begin with "unpublished". `publication_history` is empty for 9,931.

## All Ur III texts in CDLI (as of the dump)

- Catalogue rows whose `period` contains "Ur III": 111,300.
- Of those, present in the ATF dump: 77,559.
- Of those, with at least one `#tr.en` line: 2,163 (with any translation line in any language: 2,193).
- For scale: across all periods the ATF dump has 135,197 texts, 5,368 with any `#tr.en` line.

## 10 example queue tablets that DO have English in CDLI

All Administrative, 4 to 12 lines, every text line translated.

| pid | designation | provenience | en lines / text lines | first `#tr.en` line |
|---|---|---|---|---|
| P100454 | Aleppo 122 = ANM 4156 | Umma | 11 / 11 | `#tr.en: 1 gu2 of willow(?),` |
| P110083 | HLC 3 209 (pl. 107) = OIM A 31872 | Girsu | 7 / 7 | `#tr.en: 2 shekels 70 grains silver,` |
| P125051 | OrSP 47-49 162 = VAT 07311 | Umma | 8 / 8 | `#tr.en: 1 gur barley, royal (measure),` |
| P131532 | SAT 1 429 = BM 020356 | Girsu | 7 / 7 | `#tr.en: 3 male laborers at 3 shekels each,` |
| P145130 | SAT 3 1930 = YBC 01687 = BC 016428 | Umma | 10 / 10 | `#tr.en: 50 bundles of good reed` |
| P212345 | CDLJ 2002: 1 no. 5 = CMAA 002-C0009 | Puzriš-Dagan | 12 / 12 | `#tr.en: 1 fat-tailed sheep,` |
| P212349 | CDLJ 2002: 1 no. 9 = CMAA 002-C0013 | Puzriš-Dagan | 11 / 11 | `#tr.en: 2 sheep,` |
| P235696 | Fs. Pettinato, p. 42 no. 1 = Malter On-Line Cat. 1998.11 428 (Auction, photo) = Oliviero 1 | Puzriš-Dagan | 10 / 10 | `#tr.en: 2 grain-fed sheep (to) the kitchen,` |
| P380580 | PPAC 5 1715 = BM 096825 | Girsu | 9 / 9 | `#tr.en: 16 gur barley by the royal measure,` |
| P384808 | CDLJ 2009: 2 FSU 9 = FSU 09 | Puzriš-Dagan | 11 / 11 | `#tr.en: 15 suckling male lambs,` |

## 10 candidate tablets for a first CDLI submission

Selection rule (deterministic): queue genre Administrative, period Ur III, 4 to 12 lines in both our queue and CDLI's ATF, zero `#tr.` lines in any language in the dump, catalogue `translation_source` = "no translation", `primary_publication` present and not "unpublished", a single ATF entry, and no damage or uncertainty marks in CDLI's transliteration (`[ ] # ? ! < >`, `x`, `...`, or `$` lines other than blank space/seal). 6,572 queue tablets pass (Puzriš-Dagan 3,464; Umma 2,176; Girsu 932). The ten below are the first by batch then pid: 4 Puzriš-Dagan, 3 Umma, 3 Girsu. I read CDLI's transliteration of each; all are complete, with no breaks.

| pid | designation | provenience | primary_publication (CDLI) | lines | batch |
|---|---|---|---|---|---|
| P102552 | ASJ 15, p. 76 no. 8 | Puzriš-Dagan | ASJ 15, 076 8 | 9 | B0001 |
| P103048 | AUCT 1 202 = AUAM 73.0893 | Puzriš-Dagan | AUCT 1, 202 | 8 | B0001 |
| P103450 | AUCT 1 605 = AUAM 73.1511 | Puzriš-Dagan | AUCT 1, 605 | 8 | B0001 |
| P103701 | AUCT 1 856 = AUAM 73.1786 | Puzriš-Dagan | AUCT 1, 856 | 11 | B0001 |
| P100740 | Aleppo 408 = ANM 3720 | Umma | Aleppo 408 | 11 | B0004 |
| P127628 | RA 12, p. 21 no. 11 = Contenau (?) --- | Umma | RA 012, 021 11 | 7 | B0004 |
| P143829 | SAT 2 0629 = YBC 11828 = BC 025624 | Umma | SAT 2, 0629 | 11 | B0004 |
| P131408 | SAT 1 299 = BM 020431 | Girsu | SAT 1, 299 | 9 | B0005 |
| P131546 | SAT 1 444 = BM 021114A | Girsu | SAT 1, 444 | 7 | B0005 |
| P205277 | PPAC 5 0388 = BM 026080 | Girsu | PPAC 5, 0388 | 8 | B0005 |

`publication_history` is empty in the catalogue for all ten. The "lines" column is the queue's line count; it equals CDLI's count for all ten. The full passing pool is in `/home/claude/cdli-check/candidate_pool.json`.

## Limitations

- **Dump age.** The data stopped updating in August 2022. Translations added to CDLI in the four years since are invisible here. Before submitting any candidate, check its live CDLI page.
- **"No translation in CDLI" is not "never translated."** The candidates all have print editions (AUCT, SAT, PPAC, etc.) that may include translations. This check covers CDLI only.
- **The 851 tablets missing from the ATF dump** have unknown translation status. They are counted as not found, not as untranslated.
- **The catalogue's `translation_source` field is unreliable.** Of the 509 tablets with English lines, 70 are marked "no translation" in the catalogue and 335 "uncertain". Conversely, 2 tablets with a named translator in the catalogue have no `#tr.en` lines. The ATF lines, not the catalogue field, were used for every count.
- **Partial translations.** A tablet counts as "with English" if it has one `#tr.en` line. 57 of the 509 have English for fewer than 90% of their text lines. The text-line count is a pattern match on line labels, so the ratio is approximate at the margins; the counts of `#tr.en` lines are exact.
- **Queue vs catalogue period.** Our queue labels 12,853 tablets Ur III. CDLI's catalogue labels 12,850 of the queue "Ur III", 3 "Ur III ?", 14 Early Old Babylonian, 9 Old Babylonian, 4 blank, 1 Pre-Uruk V.

## UNCONFIRMED

- UNCONFIRMED: the current (2026) translation status of any tablet on live CDLI. cdli.earth is blocked from this workspace.
- UNCONFIRMED: what `#tr.ts` denotes. It appears on 9,386 lines in the dump and is not a language code I can verify from the data. It is reported under "other" as found.
- UNCONFIRMED: `#tr.dk` is treated as Danish because the text is Danish ("Efter høsten,"); the standard code would be `da`.
- UNCONFIRMED: why the 851 tablets are absent from the ATF dump (added after August 2022, or withheld from the "unblocked" file). The data does not say.
- UNCONFIRMED: whether a newer CDLI bulk dump exists elsewhere. Only this repo was reachable. The GitHub API for the repo (releases list) returned 403 from this session, so release assets were not checked.

## Files written

- `/home/claude/unsolvedhumanities/data/cdli-crosscheck.json` (new, untracked; nothing committed or pushed; no existing file touched)
- `/home/claude/cdli-check/per_tablet.jsonl.gz` (12,881 lines; also carries `n_text_lines_cdli`, `in_cdli_catalogue`, `translation_source`)
- `/home/claude/cdli-check/candidate_pool.json` (the 6,572 pids passing the candidate rule)
- `/home/claude/cdli-check/REPORT.md`
