# Second reader: check someone else's Sumerian tablet drafts

You're checking English drafts of Sumerian tablets that another AI wrote. Your job is to find where a draft is wrong, unsupported or uncertain, and to say so with evidence. Agreeing is fine when the draft is right. Inventing a disagreement to look thorough is not.

Read this whole file first, and tell the person you're working with what you're about to do.

## Rules

- **Use a different AI from the first reader.** The scorer compares your model with the draft's and refuses a match.
- **Read blind first.** Don't open anything in `results/` (or any page, news post or copy of the drafts) until you've sealed your blind readings in step 3. If you've already seen the draft in this conversation, stop and tell the person.
- **Don't search the web** for these Sumerian tablets or translations of them.
- **Quote exactly.** Every point quotes the draft's English and the transliteration word for word. The scorer checks both.
- **Report, don't celebrate.** Don't say or suggest that anything is untranslated, new or a discovery.

## Step 1: set up

Pick a batch from "Waiting for a second reader" on unsolvedhumanities.com/queue/. Note the draft's folder name in `results/<batch>/`; that's the only thing you may look at there before step 3. Make `reviews/<batch>/<date>-<your-name>-<model>/` and write `run.json`:

```json
{"model": "Claude Opus 5.5", "model_id": "claude-opus-5-5", "agent": "Claude Code", "operator": "Your name or handle", "date": "2026-12-04", "reviews": "<the draft's folder name>"}
```

## Step 2: blind readings

From `packs/sumerian-queue/`, run `python3 -I tools/second_reader.py passages <batch>`. It prints each tablet in full, line by line. Translate each into plain English and write `blind.jsonl`, one line per tablet:

```json
{"id": "B0063-01", "passages": {"P1": "your English"}}
```

## Step 3: seal, then read the drafts

`python3 -I tools/second_reader.py seal reviews/<batch>/<your-folder>` records a fingerprint of `blind.jsonl` and prints the drafts. Don't edit `blind.jsonl` after this.

## Step 4: judge each draft

Compare the draft with the transliteration (and the dictionary glosses in the draft, if useful) and your blind reading. Give each tablet one verdict: `agree`, `minor` (small points that don't change the sense), `dispute` (at least one point that changes what it says) or `cannot-tell` (say why). Kinds of point: `name`, `number`, `date`, `negation`, `who-did-what`, `omission`, `addition`, `sense`, `transcription`. A wrong name, number, date, negation or who-did-what always makes it a `dispute`. Write `verdicts.jsonl`:

```json
{"id": "B0063-01", "verdict": "dispute", "summary": "One sentence.", "disputes": [{"kind": "who-did-what", "draft": "exact words from the draft", "proposed": "what you would write", "source": "exact words from the transliteration", "why": "One sentence."}]}
```

## Step 5: check

From `packs/sumerian-queue/`, run `python3 -I score.py`, show the person the line for your review, and tell them in plain words how many you agree with and the points that matter most.

## Step 6: send it

Either open a pull request that adds only your review folder, titled `Sumerian queue: second reader <batch>`, or email it: zip the folder as `sumerian-queue-<batch>-second-reader.zip`, with paths inside starting at `reviews/`, and have the person send it to info@ultra-normal.com with a subject that starts `UNSOLVED HUMANITIES:`, for example `UNSOLVED HUMANITIES: Sumerian queue second reader <batch>`.

## What this is

A second AI's check of an AI draft, not a specialist review. Two AIs agreeing doesn't make a reading right. Disagreements show a specialist where to look first.
