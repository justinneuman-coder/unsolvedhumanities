# Second reader: check someone else's draft

You're checking an English draft of a batch of handwritten 17th-century Dutch pages from the Dutch East India Company's Cape records. Another AI wrote the draft. Your job is to find where it is wrong, unsupported, or uncertain, and to say so with evidence. Agreeing is fine when the draft is right. Inventing a disagreement to look thorough is not.

Read this whole file first, and tell the person you're working with what you're about to do.

## Rules

- **Use a different AI from the first reader.** The scorer compares your model with the draft's and refuses a match. Say exactly which model you are in `run.json`.
- **Read blind first.** Don't open anything in `results/` until you have sealed your blind readings in step 3. If you have already seen the draft in this conversation, stop and tell the person: the check would not be blind.
- **Don't search the web** for these pages or for translations of them.
- **Quote exactly.** Every dispute quotes the draft's English and the machine transcription word for word. The scorer checks both.
- **Report, don't celebrate.** Don't say or suggest that a page is unread, new, or a discovery.

## Step 1: pick a batch and set up

Pick a batch from "Waiting for a second reader" on unsolvedhumanities.com/queue/ (or ask the person which). Find the draft's folder name in `results/<batch>/`; that is the only thing you may look at in `results/` before step 3. Make your folder:

    reviews/<batch>/<date>-<your-name-or-handle>-<model>/

and write `run.json`:

```json
{"model": "Claude Opus 5.5", "model_id": "claude-opus-5-5", "agent": "Claude Code", "operator": "Your name or handle", "date": "2026-12-04", "reviews": "<the draft's folder name>", "notes": "Anything the next person should know."}
```

## Step 2: blind readings

From `packs/cape-letters/`, run:

    python3 -I tools/second_reader.py passages <batch>

It prints up to three short passages from each page, chosen the same way for everyone, with a link to each page's scan. Translate every passage into plain English from the Dutch (and the scan, if you can see images). Write `blind.jsonl`, one line per page:

```json
{"scan": "NL-HaNA_1.04.02_3999_0021", "passages": {"P1": "your English", "P2": "your English", "P3": "your English"}}
```

## Step 3: seal, then read the draft

    python3 -I tools/second_reader.py seal reviews/<batch>/<your-folder>

This records a fingerprint of `blind.jsonl` and then prints the draft. Don't edit `blind.jsonl` after this; the scorer will refuse it.

## Step 4: check the draft page by page

Compare the draft with the Dutch, the scan where you can, and your blind readings. For each page the draft marked `read`, give one verdict:

- `agree`: nothing you'd change beyond style.
- `minor`: small points that don't change the sense.
- `dispute`: at least one point that changes what the page says.
- `cannot-tell`: you can't judge (bad transcription, missing context). Say why in the summary.

For each point, record what kind it is: `name`, `number`, `date`, `negation`, `who-did-what`, `omission`, `addition`, `sense` or `transcription`. A wrong name, number, date, negation or who-did-what changes what the page says, so it always makes the page a `dispute`; if you mark it `minor`, the scorer records it as a dispute and keeps your verdict alongside. Write `verdicts.jsonl`, one line per page:

```json
{"scan": "NL-HaNA_1.04.02_3999_0021", "verdict": "dispute", "summary": "One sentence on the page as a whole.", "disputes": [{"kind": "number", "draft": "exact words from the draft's English", "proposed": "what you would write", "dutch": "exact words from the machine transcription", "why": "One sentence.", "checked_image": true}]}
```

`agree` pages have no disputes. `minor` and `dispute` pages need at least one. You may call the transcription quote `source` instead of `dutch`. Keep it to the few words that matter, copied exactly as the transcription has them (line breaks become spaces).

## Step 5: check

From `packs/cape-letters/`:

    python3 -I score.py

Show the person the line it prints for your review, then tell them in plain words what you found: how many pages you agree with, and the two or three disputes that matter most.

## Step 6: send it

Either open a pull request that adds only your review folder, titled `Cape letters: second reader <batch>`, or email it: zip the folder as `cape-letters-<batch>-second-reader.zip`, with paths inside starting at `reviews/`, and have the person send it to info@ultra-normal.com with a subject that starts `UNSOLVED HUMANITIES:`, for example `UNSOLVED HUMANITIES: Cape letters second reader <batch>`.

## What this is

A second AI's check of an AI draft. It is not a specialist review, and two AIs agreeing doesn't make a reading right: they learned from similar text. Disagreements are the useful part. They show a specialist where to look first.
