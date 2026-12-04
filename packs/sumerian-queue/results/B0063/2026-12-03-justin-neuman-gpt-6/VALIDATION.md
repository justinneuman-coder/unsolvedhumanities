# Validation of B0063

Unverified. Not yet reviewed by an Assyriologist.

The initial local run of the repository's unchanged Python score.py reported 25/25 drafts and 216/267 word matches (81%). score.py --check passed. The exact word and first-gloss rate is 80.9%; all 14 numerical tokens matched, as did 63/71 names and 139/182 other words.

Fourteen English translations were then revised from the dictionary feedback. No scored gloss was altered. The original drafts, notes, highlights and metadata are preserved in blind/ with the exact hashes recorded before scoring; tasks.jsonl matches its original checkpoint as well.

After the workspace disconnected, package preparation continued from these records. The final source input and all five original checkpoint files were verified against their recorded SHA-256 values. The final score JSON was reconstructed from the observed first-pass outcomes and unchanged glosses, for verification by the unchanged Python checker in the repository workflow.

The completed package also passes the performed in-memory checks for 25 unique source IDs in the original order; one gloss for each of the 267 numbered words; unchanged first-gloss answers; 14 logged English revisions; literal final highlight quotations; correct source identifiers and links; and the source queue's checksum and gzip CRC32. See verification.json and BLIND_CHECKPOINT.json.

The GitHub workflow must independently rescore score.json against the full queue and build the site. Its result is recorded on the pull request, rather than assumed here.

These checks establish file consistency and traceability. They do not measure the accuracy of the English or constitute independent scholarly review.
