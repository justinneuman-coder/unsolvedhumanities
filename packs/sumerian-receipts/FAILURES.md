# Failures and findings

What went wrong, and what the run turned up, kept on the record. Newest first.

## 28 November 2026: first run (Claude Opus 5.5)

**Result.** 1,448 of 1,522 words match ePSD2's glosses (95.1%): all 263 numbers, 389 of 409 names, 796 of 850 other words. 0 of 25 tablets recited from their CDLI numbers. 100 English drafts.

**Score caveat: alternatives helped.** 318 of the 850 word glosses list more than one meaning, such as "to take, seize." The locked method counts a match on any of them. Counting only the first meaning gives 1,404 of 1,522 (92.2%). Both numbers are published. The next task set will require one meaning per word.

**Finding: a likely error in ePSD2's glosses.** ePSD2 is inconsistent about `du₁₁-ga`. On S067 (P407598) it reads it as the man Duga. On S014 (P126130), S043 (P101794), S079 (P126093) and S098 (P201073) it glosses the same word as the verb "to speak," six times in all. That includes the seal impression on S043 and S079, "Duga, scribe, son of Lu-Ningirsu, shepherd of the stockyard," where it can only be a name. The model read it as the name every time, and was scored wrong all six times. We think these are gloss errors. This is a proposal for ePSD2's editors, not a correction we've made.

**Most misses are wording, not reading.** Of 74 misses:

- 27 are "to destroy" for `ba-hul` and `mu-hul`. ePSD2 glosses the verb as "(to be) bad, evil," and the year names mean "was destroyed."
- 8 are "to receive" for `šu ba-ti`. ePSD2 glosses the verb as "(to be) near to." The phrase means "received."
- 5 are `šu-gid₂`, where ePSD2's gloss is itself uncertain ("animals unfit for work?").
- Others are the same meaning in other words: "commissioner" for administrator, "envoy" for secretary, "extra" for exceed, "there was none" for acquire.

**Scorer bug: hyphens.** "Cupbearer" didn't match ePSD2's "cup-bearer," because the scorer splits on the hyphen. It's logged here, and the scorer stays as it is for this run.

**Name readings that differ.** Some names are read differently in ePSD2, and both readings are in use. Examples: the month `maš-da₃-gu₇` (Mašdagu, normalized by ePSD2 as Ezem-maškug), `dingir-ba-ni` (Dingir-bani or Ilum-bani), `{d}lamma-igi-du` (Lamma-igidu or Lamma-palil), and `ARAD₂-mu` (Ardu-mu or Aradŋu).

**Model errors.** Some misses are plain misreadings:

- `mar-sa-aš` is "shipyard" (marsa). The model read it as a name.
- `e₂-gu-la` is glossed "prison." The model read it as "great house," its literal meaning.
- On the boat `ma₂-dara₃-abzu`, the model added the word "boat" to the name gloss, which broke the name match.

**What the score does not show.** Word glosses don't check who gave what to whom. Every translation is a draft until a reader of Sumerian checks it. These are also among the most formulaic texts in Sumerian: most are one-line livestock receipts in the same pattern. A high score here says little about harder texts.

**Run caveat: not independent.** The same Claude session built the pack, wrote the scorer and ran it. The answer key was written by script and not opened before scoring, and the recall test came before any tablet was shown. An outside run is the real test.


**Rescored 4 December 2026.** After an outside audit, name matching no longer accepts a short fragment of a longer name, a number gloss must lead with the right number, and a list of more than six guesses no longer counts. New result: 1,431 of 1,522 (94.0%); names 372 of 409 (was 389). Numbers and other words unchanged. The earlier figure above is kept as it was reported.
