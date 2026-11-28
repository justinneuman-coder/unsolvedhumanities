# Failures

What went wrong, kept on the record. Newest first.

## 28 November 2026: first calibration run (Claude Opus 5.5)

**Pack bug: 7 hidden "words" aren't words.** Tasks T024, T061, T076, T094, T108, T158 and T178 hide strings EDH prints in capitals, such as `ICOIILA` and `NCRIM`: letters on the stone that the editors could not interpret. No model can restore those, and a scholar wouldn't ask one to. They were found only after scoring. They stay in v1's headline score and are flagged, and rules 2 excludes them from future task sets.

**Pack bug: raw notation in 11 texts.** Tasks T014, T032, T044, T057, T066, T122, T125, T128, T174, T180 and T190 show EDH's internal variant notation, for example `Pr<ae=EN>sens#Pr<ae>sens#PRENSENS`. It's in EDH's text itself. It's readable but noisy. Rules 2 skips such texts.

**Scoring question: spelling on the stone.** T145 hides `Ponpeius`, a variant spelling of `Pompeius`. The model guessed `Pompeius`, and it's scored as a miss. Whether a restoration should match the carver's spelling or the standard one is a question for an epigrapher.

**Model failure: names.** Most of the 109 first-guess misses are personal names (T001 `Saxia`, T004 `Pisinus`, T077 `Plaecusa`). The model fell back on common Roman names. That's expected, and it's the honest limit of restoration without a family member named elsewhere in the text.

**Model failure: a famous line, misremembered.** T196 hides `livide` in a known verse ("omnibus invideas, livide, nemo tibi"). The model guessed `invide`. Memory of the formula was close and wrong.

**Run caveat: not independent.** The run was done by the same Claude session that built the pack. The answer key was written by script and not opened before scoring, and the recall probe was answered before any task text was shown. An outside run on another model is the real test.
