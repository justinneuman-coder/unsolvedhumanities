# Verification status

**Builder checks and independent model verification passed. Human reader review is pending.**

- `score.py --check` reported `PASS: 114 items across 18 batches`. Every item is assigned once.
- Batch selector returned `ottoman-turkish-006`. The draft validator accepted a structural test with 8 placeholder records and rejected an empty submission. This exercised tooling only.
- Builder checked that serialized queue rows match the raw extraction and linked source terms. The raw SHA-256 is in SOURCE_MANIFEST.json.
- A different model checked raw sizes and SHA-256s, traced 20 of 20 sampled items to their source and re-read the linked reuse terms. Sampling used Python random.sample in queue file order with seed 731902.
- Independent dry run selected `ottoman-turkish-003` and passed the structural checker with 1 AI-generated English draft records and uncertainty notes. Reader grading is pending.
- Sampled IDs: `meh_ah_101`, `jan_ae_47`, `mus_ah_21`, `nut_mk_10`, `meh_ah_77`, `jan_ae_92`, `mus_ah_5`, `jan_ae_129`, `gen_mk_14`, `mus_ah_30`, `meh_ah_12`, `bed_rn_26`, `kad_am_14`, `meh_ah_119`, `meh_ah_8`, `jan_ae_94`, `nes_tn_24`, `bed_rn_17`, `bed_rn_22`, `meh_ah_25`.
- Volunteer pilot and language-reader grading are pending. Status remains Planned. Not open yet.
