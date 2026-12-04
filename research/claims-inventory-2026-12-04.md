# Claims inventory, 4 December 2026

Phase 0 of the response to the red-team audit of 4 December 2026 (findings UH-01, UH-02, UH-04, UH-06, UH-11). Every place the site or its work prompts claimed or invited a claim of novelty ("first", "unread", "never translated", "no English we know of", "found", "discovery"), the evidence behind it, and what we changed. Searched: the built site (all pages), every pack's AGENT.md, METHOD.md and score.py, the in-browser activity script, problem files and news.

The rule now: say what a source or search actually shows, with its scope. Novelty is unknown unless a recorded search says otherwise. The site never says "first" except as a defined level on the checks page, and nothing has reached that level.

## Work prompts (what volunteers' AIs are told)

| Where | Before | Evidence | After |
| --- | --- | --- | --- |
| packs/egyptian-queue/AGENT.md, step 6 | "your English may be the first English rendering of these exact sentences anyone has published. Give them that moment." | None. The sentences are drawn from TLA, many from works with published English. One (E0002-12) is from the Chester Beatty I love-song cycle, translated on UCL's Digital Egypt site. | Step renamed "tell the person what's in it". Says many Egyptian texts have published English and this batch is a test against the Egyptologists' German. Forbids first/discovery language. |
| packs/sumerian-queue/AGENT.md, step 4 | "none of these tablets has been put into English before, so they may be the first people in about 4,000 years to understand what it says. Give them that moment." | Absence of English in Oracc's 2022 data only. 509 queue tablets have English in CDLI's 2022 data. | Says Oracc's data is one database; some tablets have English in CDLI or print. Forbids first/discovery language. |
| packs/cape-letters/AGENT.md, intro and step 4 | "As far as we know, none of these pages has a published English translation." / "Give them that moment." | Catalogue and online search of Leibbrandt, Moodie, Thom and Theal (research/cape-prior-english-2026-11-30.md). No page-level alignment with Cape Town copies. | Says older English exists for parts of the records, sometimes from other copies, and these pages haven't been checked against it. Forbids first/discovery language. |
| All three highlight steps | One to three "most interesting" items; quote "the line of your English". | n/a | New format, as Justin asked: "What's in it", one to five numbered items, each a plain headline sentence, then what happens, why it matters, and whose voice or what fact the record leaves out. Quote must appear word for word in the AI's English. |
| packs/cape-letters/score.py, docstring | "these pages have never been put into English" | As above. | "we have no reference English for these pages". Scorer output unchanged; `--check` passes. |
| packs/cape-letters/METHOD.md | "'No published English translation' is to the best of our knowledge." | As above. | "We make no first-English claim for any page." Names the older English and says a page-level claim needs a recorded search. |
| static/js/trial.js, Cape prompt and result | "As far as we know, this page has never been published in English" (twice) | As above. | Says parts of the records have older English and the page hasn't been checked against it. |
| static/js/trial.js, Sumerian prompt | "tablets that don't have one yet" | Oracc's data only. | "tablets that have no English in Oracc's data". |

## Public pages

| Page | Before | Evidence | After |
| --- | --- | --- | --- |
| Home, meta description | "Sumerian tablets with no English we know of" | Oracc's data only. | "no English in Oracc's data" |
| Home, lead | "draft a first English reading" | None. | "draft an English reading" |
| Home, buttons | "Read what we've found"; news banner "Read what we found" | n/a | "Read with us"; "Read what's in it" |
| Home and /run/tablet/ | "never put into English on Oracc" | Oracc's data. Accurate but reads as a general claim. | "with no English translation in Oracc's data" |
| /run/batch/ | "You may be the first person in thousands of years to understand it." | None. | Removed. "Your AI tells you what your batch contains that's worth knowing." |
| /queue/ | "Queues of real material with no English we know of"; "ready for a first English draft" | Not true for the Egyptian queue (German reference translations; English exists for some works). | "each labeled with what we know about earlier English"; "ready for an English draft", with the CDLI and print caveat. |
| Problem pages with a queue (cuneiform, Egyptian, VOC) | "Material with no English we know of is waiting" | As above. | "Real material is waiting… each batch labeled with what we know about earlier English." |
| Batch pages, highlights (B0001, C1588 to C1590) | Heading "First seen in this batch"; "Found by [name] with [model]" | None. | "What's in this batch"; "Picked out by [name] with [model], unverified". |
| /finds/ | Title "Finds" | The items are tests, data errors and good stories, not discoveries. | "From the runs" (URL unchanged). |
| /about/ | "Opening the unread archive"; "so much of this material is unread" | Overstates. | "little-read archives"; "little read". |
| /news/1665-wooden-pears/ | Heading "What we found"; "we haven't found a published English version of this letter" | Leibbrandt's letters-despatched volumes stop at 1662. Moodie's extracts and the Cape Town copies not searched for this letter. | Heading "What's in the letter". "We haven't yet searched Moodie's 1838 extracts or the Cape Town copies, so we make no claim that this is the first English. It's a new draft, made this week." |
| /scribebench/ladder/ | "real work on unread texts" | Loose. | "real work on difficult texts" |

## Badge

| Where | Before | Evidence | After |
| --- | --- | --- | --- |
| Status ladder (build.mjs) and /checks/ | "Cross-checked: two runs by different AI models both passed the checks" | The badge counts distinct model names. It never compares the translations, so two contradictory readings would earn it, and two names for one model would too. | "Two readings: two runs labeled with different AI models both passed the format checks. Nobody has compared the two translations yet." The checks page says a real claim-by-claim comparison is being built. No page currently carries this badge. |

## Kept, with reasons

| Page | Wording | Why it stays |
| --- | --- | --- |
| Herculaneum problem page, home, board | "More than 600 carbonized scrolls… still unopened and unread" | A physical fact about unopened scrolls, widely reported. |
| Renaissance Latin problem page, home, board | "By one project's estimate, about 98% of early modern Latin works have never been put into English" | Attributed estimate. |
| /checks/ | "First known English" | A defined top level on the novelty scale. Nothing on the site has reached it. |
| /checks/ | "We found no published English for letters sent from the Cape in 1663 to 1680… each claim still has to be checked page by page" | Scoped to the recorded search, and says so. |
| Latin inscriptions pack | "It is not a discovery" | Already the right kind of statement. |

## Not fixed in Phase 0

- Pull request #5 (Egyptian E0001 to E0002) is on hold. Before merging, it needs E0002-12 recorded as known English (UCL Digital Egypt, Chester Beatty I verso C, stanza seven of the love-song cycle), the batch labeled as calibration, and the German translators credited. The other 49 sentences: novelty unknown.
- Pull requests #3 and #4 wait for the Phase 1 scorer fixes.
- Contributors' own highlight texts are shown as written. Phase 1 adds a check that each quote appears in the answer.
- Per-item novelty records, so the site generates its wording from evidence rather than from hand-edited copy: Phase 1.
