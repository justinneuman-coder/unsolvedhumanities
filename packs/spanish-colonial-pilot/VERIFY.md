# Verification status

**Builder checks and independent model verification passed. Human reader review is pending.**

- `score.py --check` reported `PASS: 56 items across 7 batches`. Every item is assigned once.
- Batch selector returned `spanish-colonial-006`. The draft validator accepted a structural test with 8 placeholder records and rejected an empty submission. This exercised tooling only.
- Builder checked that serialized queue rows match the raw extraction and linked source terms. The raw SHA-256 is in SOURCE_MANIFEST.json.
- A different model checked raw sizes and SHA-256s, traced 20 of 20 sampled items to their source and re-read the linked reuse terms. Sampling used Python random.sample in queue file order with seed 731902.
- Independent dry run selected `spanish-colonial-006` and passed the structural checker with 8 AI-generated English draft records and uncertainty notes. Reader grading is pending.
- Sampled IDs: `ameca-l86`, `ameca-l146`, `ameca-l88`, `ameca-l114`, `ameca-l90`, `ameca-l64`, `ameca-l74`, `ameca-l134`, `ameca-l132`, `ameca-l34`, `ameca-l98`, `ameca-l56`, `ameca-l72`, `ameca-l92`, `ameca-l144`, `ameca-l104`, `ameca-l130`, `ameca-l76`, `ameca-l60`, `ameca-l54`.
- Volunteer pilot and language-reader grading are pending. Status remains Planned. Not open yet.
