# Method: the Sumerian work queue

## What this is
Unlike the other packs, this one is real work, not a test. Every tablet in the queue is an intact, fully glossed Ur III text from the Oracc ePSD2 corpus (epsd2/admin/ur3) with no English translation on Oracc. Each run drafts English that, as far as Oracc shows, didn't exist before.

## The queue
- Source: the Oracc JSON export of epsd2/admin/ur3, released under CC0 (export timestamp 2022-12-07). 80,181 texts; 3 carry an English translation on Oracc.
- Kept: texts where every sign is intact and every word is glossed, with 4 to 80 words, not already in another Unsolved Humanities pack. 12,881 tablets.
- Batches: grouped by genre and place, 25 tablets each; leftovers grouped into mixed batches; order shuffled with seed 2026. 516 batches. See `queue/batches.json`.
- A batch with a run in `results/` counts as done. A second run on the same batch is welcome: it's a second opinion.

## What is checked
Every word's gloss is checked by code against the dictionary's reading (ePSD2), exactly as in the Sumerian receipts pack: numbers by value, names by spelling, other words by shared meaning. The English translation is not scored by code. It is a draft for scholars to judge.

## What this can't tell you
- A high word score doesn't mean the translation is right. Only a reader of Sumerian can judge the sentence.
- The dictionary's readings are partly made by machine and contain errors. The score is a floor.
- There's no memory test in this pack. The tablets have no English translation to remember, but a model may have seen their transliterations.
- The dictionary readings sit in this repository. A run's honesty rests on the operator's word.
- "No English translation on Oracc" doesn't mean nobody has ever translated a tablet in print.

## Labels
Every draft is published as: Unverified. Not yet reviewed by an Assyriologist.
