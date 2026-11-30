# Verification status

**Builder checks and independent model verification passed. Human reader review is pending.**

- `score.py --check` reported `PASS: 50 items across 9 batches`. Every item is assigned once.
- Batch selector returned `manchu-008`. The draft validator accepted a structural test with 6 placeholder records and rejected an empty submission. This exercised tooling only.
- Builder checked that serialized queue rows match the raw extraction and linked source terms. The raw SHA-256 is in SOURCE_MANIFEST.json.
- A different model checked raw sizes and SHA-256s, traced 20 of 20 sampled items to their source and re-read the linked reuse terms. Sampling used Python random.sample in queue file order with seed 731902.
- Independent dry run selected `manchu-009` and passed the structural checker with 2 AI-generated English draft records and uncertainty notes. Reader grading is pending.
- Sampled IDs: `mnc-l465-s8-p1`, `mnc-l465-s9-p1`, `mnc-l465-s15-p1`, `mnc-l465-s10-p1`, `mnc-l465-s3-p3`, `mnc-l465-s4-p1`, `mnc-l461-s1-p1`, `mnc-l465-s10-p5`, `mnc-l465-s1-p1`, `mnc-l465-s3-p7`, `mnc-l465-s10-p2`, `mnc-l465-s17-p7`, `mnc-l465-s12-p2`, `mnc-l465-s17-p2`, `mnc-l465-s5-p1`, `mnc-l465-s3-p1`, `mnc-l462-s3-p1`, `mnc-l461-s2-p1`, `mnc-l465-s3-p5`, `mnc-l465-s17-p4`.
- Volunteer pilot and language-reader grading are pending. Status remains Planned. Not open yet.
