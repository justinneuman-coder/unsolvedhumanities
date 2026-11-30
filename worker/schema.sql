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
