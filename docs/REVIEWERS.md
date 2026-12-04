# Reviewer keys

How reviewer keys for the Sent in page are issued, scoped, rotated and revoked. Only Justin Neuman issues keys.

## Roles

- **Editor.** May judge any submission and is the only role that can hide one. Editors are project staff.
- **Reviewer.** May judge only submissions in their field: `sumerian` (tablets and batches), `egyptian`, `cape` or `latin`. A key for one field is refused on any other with a plain message.

Every judgment is appended to `review_events` with the reviewer's name, role and field, the old and new status, the note, and a SHA-256 fingerprint of the exact text judged. The table refuses updates and deletes. The current status on a submission is the latest event; earlier judgments stay visible under "Review history" on the Sent in page. Marks made before 4 December 2026 were not logged.

## Issuing a key

1. Make a long random key (32 or more characters), for example `python3 -c "import secrets; print(secrets.token_urlsafe(32))"`.
2. Store only its hash:

       INSERT INTO reviewers (key_hash, name, field, role, expires_at)
       VALUES ('<sha256 of the key>', 'Full Name', 'egyptian', 'reviewer', '2027-12-31T23:59:59Z');

3. Send the key to the person privately. Don't keep a copy. If it's lost, issue a new one.

Keys expire on `expires_at`; leave it null only for editors. A year is the default for reviewers.

## Rotating

Issue a new key, then revoke the old one. Rotate at least yearly, and at once if a key may have been seen by someone else.

## Revoking

    UPDATE reviewers SET revoked_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE name = 'Full Name' AND revoked_at IS NULL;

A revoked key stops working on the next request. Its past judgments stay in the history under the reviewer's name.

## On the reviewer's device

The Sent in page keeps a key for the browser session only, unless the reviewer ticks "Remember on this device". "Stop reviewing on this device" removes it either way. Don't use "remember" on a shared computer.
