-- Client links. All times are milliseconds since 1970.
CREATE TABLE share_links (
  token TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- Salted hash, see server/src/passwords.ts. Null means no password.
  password_hash TEXT,
  expires_at INTEGER NOT NULL,
  -- Null means no limit.
  max_views INTEGER,
  current_views INTEGER NOT NULL DEFAULT 0,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_accessed_at INTEGER,
  -- Password attempts since attempts_since, to stop guessing.
  attempts INTEGER NOT NULL DEFAULT 0,
  attempts_since INTEGER NOT NULL DEFAULT 0
) STRICT;

-- The projects each link may show.
CREATE TABLE share_link_concepts (
  token TEXT NOT NULL REFERENCES share_links (token) ON DELETE CASCADE,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (token, project_id)
) STRICT;

CREATE TABLE access_log (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL REFERENCES share_links (token) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  ip TEXT,
  outcome TEXT NOT NULL
) STRICT;

CREATE INDEX access_log_by_token ON access_log (token, at);
