# Drafting and review method

`queue/items.jsonl.gz` stores one UTF-8 JSON object per item. `queue/batches.json` lists batch IDs, groups and item IDs. Item locators are relative to the cited raw source. The raw manifest records the source URL, byte count and SHA-256. The raw source itself is supplied in the companion acquisition ZIP.

Read each entry with its local context. Preserve unusual names, dates and units, marking uncertainty in notes. Search for existing English by work and passage before making coverage claims. Use a linked reference only after the initial draft when the passage serves as a comparison test. Record the source of any existing English separately.

Run the structural checker, then ask a reader to check fidelity, omissions, names and whether uncertainty is represented fairly. Keep all outputs marked draft. Use “no English we know of” only when you can point to the passage-level search behind the claim.

Batches preserve source sequence within each batch and are shuffled as units with seed 2026. The offline selector returns the first open batch, skipping IDs supplied with `--done`.

## Source-specific guidance

Keep Manchu Unicode spaces and joiners intact. For comparison items, draft from native script before opening the published English linked in SCOUT.md. Preserve transcription gap markers and flag unfamiliar characters. This is a Unicode script-reading pilot.
