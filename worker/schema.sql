-- D1 database "unsolvedhumanities" (id 9369f26e-27e7-48d1-99ce-223027b81a48). Already applied.
CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  kind TEXT NOT NULL, item TEXT NOT NULL, app TEXT, verdict TEXT, answer TEXT NOT NULL,
  name TEXT, email TEXT, note TEXT,
  status TEXT NOT NULL DEFAULT 'unverified', reviewer TEXT, review_note TEXT, reviewed_at TEXT,
  ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_sub_item ON submissions(item);
CREATE INDEX IF NOT EXISTS idx_sub_created ON submissions(created_at);
CREATE TABLE IF NOT EXISTS reviewers (
  key_hash TEXT PRIMARY KEY, name TEXT NOT NULL, field TEXT,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

-- ScribeBench. Answer keys (sb_keys) are loaded straight into D1 and are not in this repository.
CREATE TABLE IF NOT EXISTS sb_keys (form TEXT NOT NULL, n INTEGER NOT NULL, spec TEXT NOT NULL, PRIMARY KEY (form, n));
CREATE TABLE IF NOT EXISTS sb_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  form TEXT NOT NULL, model TEXT NOT NULL, score INTEGER NOT NULL, total INTEGER NOT NULL, bluffs INTEGER NOT NULL,
  bits TEXT NOT NULL, answers TEXT, search TEXT, ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_sbruns_model ON sb_runs(model);
CREATE TABLE IF NOT EXISTS sb_secret (k TEXT PRIMARY KEY, v TEXT NOT NULL);

-- ScribeBench Ladder runs. Puzzles are public; keys are encrypted in data/ladder-keys.enc.json.
CREATE TABLE IF NOT EXISTS sb_ladder_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  puzzle TEXT NOT NULL, n INTEGER NOT NULL, mode TEXT NOT NULL, model TEXT NOT NULL,
  score INTEGER NOT NULL, total INTEGER NOT NULL, wrong INTEGER NOT NULL, skipped INTEGER NOT NULL,
  bits TEXT NOT NULL, answers TEXT, ip_hash TEXT
);
CREATE INDEX IF NOT EXISTS idx_ladder_ip ON sb_ladder_runs(ip_hash, created_at);

-- Reviewer roles and key lifecycle (added 4 December 2026; the ALTERs run once). Editors can judge anything and hide;
-- reviewers judge only their field. Revoked or expired keys stop working at once.
ALTER TABLE reviewers ADD COLUMN role TEXT NOT NULL DEFAULT 'reviewer';
ALTER TABLE reviewers ADD COLUMN revoked_at TEXT;
ALTER TABLE reviewers ADD COLUMN expires_at TEXT;

-- Every review judgment, appended and never edited. answer_sha256 fingerprints the exact text judged.
CREATE TABLE IF NOT EXISTS review_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  submission_id INTEGER NOT NULL, reviewer TEXT NOT NULL, role TEXT, field TEXT,
  prev_status TEXT, new_status TEXT NOT NULL, note TEXT, answer_sha256 TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_events_sub ON review_events(submission_id);
CREATE TRIGGER IF NOT EXISTS review_events_no_update BEFORE UPDATE ON review_events BEGIN SELECT RAISE(ABORT, 'review history is append-only'); END;
CREATE TRIGGER IF NOT EXISTS review_events_no_delete BEFORE DELETE ON review_events BEGIN SELECT RAISE(ABORT, 'review history is append-only'); END;

-- Which version of /terms/ applied to each submission (added 4 December 2026; run once).
ALTER TABLE submissions ADD COLUMN terms_version TEXT;
