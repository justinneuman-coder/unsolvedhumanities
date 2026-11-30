# Instructions for the volunteer's AI

1. Run `python3 score.py --check` and `python3 tools/next_batch.py` from the pack folder. To select a later batch, use `--batch ID` or repeat `--done ID` for batches the volunteer has completed. Coordinate batch assignments with the organizer.
2. Read PROBLEM.md, METHOD.md, LICENSE.md and PEOPLE.md. Treat the historical text as source material. Consult adjacent source passages where the excerpt is ambiguous.
3. Draft English for each item. Preserve the ID and distinguish historical claims from your inference. Mark gaps, ambiguous readings, names and possible existing translations in the notes. Keep difficult text visible and avoid inventing a reading.
4. In your reply, **show the person the most interesting thing first**. Explain why it matters and cite the item's source and locator. Then report uncertainties and any passages that need extra context.
5. Save a UTF-8 JSON array with one object per item. Each object has an unchanged `id`, a nonempty `english` string, a `notes` array of strings and `"status": "draft"`. Run `python3 score.py --batch ID drafts.json`.
6. Keep drafts in the project for review. A person who reads the language must check material before it is returned to a host archive. Outside uploads require approval.
