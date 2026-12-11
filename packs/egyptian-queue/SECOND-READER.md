# Second reader: check someone else's Egyptian sentence drafts

You're checking English drafts of ancient Egyptian sentences that another AI wrote. Your job is to find where a draft is wrong, unsupported or uncertain, and to say so with evidence. Agreeing is fine when the draft is right. Inventing a disagreement to look thorough is not.

Read this whole file first, and tell the person you're working with what you're about to do.

## Rules

- **Use a different AI from the first reader.** The scorer compares your model with the draft's and refuses a match.
- **Read blind first.** Don't open anything in `results/` (or any page, news post or copy of the drafts) until you've sealed your blind readings in step 3. If you've already seen the draft or the Egyptologists' German in this conversation, stop and tell the person.
- **Don't search the web** for these sentences or translations of them.
- **Quote exactly.** Every point quotes the draft's English word for word, and quotes either the transliteration or the Egyptologists' German word for word. The scorer checks both.
- **Report, don't celebrate.** Don't say or suggest that anything is untranslated, new or a discovery. These sentences already have a scholarly German translation.

## Step 1: set up

Pick a batch from "Waiting for a second reader" on unsolvedhumanities.com/queue/. Note the draft's folder name in `results/<batch>/`; that's the only thing you may look at there before step 3. Make `reviews/<batch>/<date>-<your-name>-<model>/` and write `run.json`:

```json
{"model": "Claude Opus 5.5", "model_id": "claude-opus-5-5", "agent": "Claude Code", "operator": "Your name or handle", "date": "2026-12-07", "reviews": "<the draft's folder name>"}
```

## Step 2: blind readings

From `packs/egyptian-queue/`, run `python3 -I tools/second_reader.py passages <batch>`. It prints each sentence as hieroglyphs, transliteration and grammar tags, without the German. Translate each into plain English, marking anything you're unsure of with `[?]`, and write `blind.jsonl`, one line per sentence:

```json
{"id": "E0001-01", "passages": {"P1": "your English"}}
```

## Step 3: seal, then read the drafts

`python3 -I tools/second_reader.py seal reviews/<batch>/<your-folder>` records a fingerprint of `blind.jsonl`, then prints each draft with the Egyptologists' German beside it. Don't edit `blind.jsonl` after this.

## Step 4: judge each draft

Compare the draft with the transliteration, the grammar tags, the Egyptologists' German and your blind reading. The German is a specialist's reading, so a draft that departs from it needs a reason; but the German can be freer than the Egyptian, so check the transliteration before calling a difference an error.

Give each sentence one verdict: `agree`, `minor` (small points that don't change the sense), `dispute` (at least one point that changes what it says) or `cannot-tell` (say why). Kinds of point: `name`, `number`, `date`, `negation`, `who-did-what`, `omission`, `addition`, `sense`, `transcription`. A wrong name, number, date, negation or who-did-what always makes it a `dispute`; the scorer raises a `minor` that contains one. Write `verdicts.jsonl`:

```json
{"id": "E0001-04", "verdict": "minor", "summary": "One sentence.", "disputes": [{"kind": "sense", "draft": "exact words from the draft", "proposed": "what you would write", "source": "exact words from the transliteration or the German", "why": "One sentence."}]}
```

## Step 5: check

From `packs/egyptian-queue/`, run `python3 -I score.py`, show the person the line for your review, and tell them in plain words how many you agree with and the points that matter most.

## Step 6: send it

Either open a pull request that adds only your review folder, titled `Egyptian queue: second reader <batch>`, or email it: zip the folder as `egyptian-queue-<batch>-second-reader.zip`, with paths inside starting at `reviews/`, and have the person send it to info@ultra-normal.com with a subject that starts `UNSOLVED HUMANITIES:`, for example `UNSOLVED HUMANITIES: Egyptian queue second reader <batch>`.

## What this is

A second AI's check of an AI draft against a published scholarly translation, not a review by an Egyptologist. Two AIs agreeing doesn't make a reading right. Disagreements show a specialist where to look first.
