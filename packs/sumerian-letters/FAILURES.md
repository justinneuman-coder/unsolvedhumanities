# Failures and findings

What went wrong, and what the runs turned up. Newest first.

## 28 November 2026: first run (Claude Opus 5.5)

**Result.** 1,039 of 1,289 word readings match ePSD2's glosses (80.6%), one meaning per word: all 136 numbers, 302 of 340 names, 601 of 813 other words. 0 of 15 texts recited from their CDLI numbers. 60 English drafts.

**Scorer bug: two real words were treated as filler.** The scorer drops "and" and "be" as stopwords, so a correct "and" (`u₃`) or "to be" can never match. That cost 16 readings. With it fixed, the score would be 1,055 of 1,289 (81.8%). The headline stays at 80.6%, because the method was locked. The fix goes into the next task set.

**Finding: verbs tagged as unknown names.** In 15 places, ePSD2's lemmatization tags an ordinary word as an unidentified name, written with dots. Examples: `he₂-na-ab-šum₂`, "let him give it," one of the commonest phrases in Ur III letters, as "He₂.na.ab.šum₂" (L033, and `ha-na-ab-šum₂-e` in L019); `šeš-mu-ke₄`, "my brother," as "Šeš.mu" (L039); `in-na-la₂-e-ne` and `nu-un-la₂-eš`, "they will pay" and "they did not pay," as names (L009); and `iri-ba`, "in his city," as "Iri.ba" (L001). We think these are machine-tagging fallbacks, not scholars' readings, and we list them as suggestions for ePSD2's editors.

**Finding: a person read as a ditch.** In L050, `a-da-ga dumu a-ab-ba-mu`, "Adaga, son of A'abbamu," is in a list of witnesses, but ePSD2 glosses `a-da-ga` as "irrigation ditch." It is a man.

**Duga again.** As in the receipts pack, ePSD2 glosses `du₁₁-ga`/`dug₄-ga` as "to speak" in L003, L005 and L057, where the seal on the same tablet reads "Duga, scribe, son of Lu-Ningirsu."

**Most other misses are wording.** "Before" for `igi` in witness lists (29 times; ePSD2: "face"). "To receive" for `šu ... ti` (ePSD2: "to be near to"). "To destroy" for `hul` (ePSD2: "to be bad"). Month names such as `sig₄-a`, which ePSD2 glosses as "brick."

**Model errors.** In L025, `dumu-da-ba`, `sag-tag-ga` and `dumu-gu₄-gur` are categories of agricultural workers. The model read them as personal names, and that letter's draft is wrong because of it. In L018, `geme₂ dingir-ra` may be "the god's female worker," not a slave woman of a man named Dingira, so that draft may misidentify a person. Several drafts are marked [?] where the model was unsure. They should be read as guesses.

**Run caveat: not independent, and not blind to the receipts.** The same Claude session built this pack, and had already seen the receipts pack's scored misses (for example, that `mar-sa` is "shipyard"). That knowledge can only have helped. The answer key was written by script and not opened before scoring, and the recall test came before any text was shown.


**Rescored 4 December 2026.** After an outside audit, name matching no longer accepts a short fragment of a longer name, a number gloss must lead with the right number, and a list of more than six guesses no longer counts. New result: 1,034 of 1,289 (80.2%); names 297 of 340 (was 302). Numbers and other words unchanged. The earlier figure above is kept as it was reported.
