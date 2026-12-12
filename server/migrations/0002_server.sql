-- Projects whose files have been uploaded for sharing. Clients always see the latest upload.
CREATE TABLE shared_projects (
  project_id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL,
  entry_path TEXT NOT NULL,
  file_count INTEGER NOT NULL,
  total_bytes INTEGER NOT NULL,
  uploaded_at INTEGER NOT NULL
) STRICT;

-- One visit counts as one view, and lasts through reloads. Only hashes of the
-- secrets are kept, so a copy of the database doesn't let anyone in.
CREATE TABLE visits (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL REFERENCES share_links (token) ON DELETE CASCADE,
  -- Cookie on the app's origin: continues the visit after a reload.
  secret_hash TEXT NOT NULL,
  -- Works once, for a minute: carries the visit over to the preview origin.
  ticket_hash TEXT,
  ticket_expires_at INTEGER,
  -- Cookie on the preview origin: needed for every file.
  file_secret_hash TEXT,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE INDEX visits_by_ticket ON visits (ticket_hash);
CREATE INDEX visits_by_expiry ON visits (expires_at);

CREATE TABLE admin_sessions (
  secret_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
) STRICT;

CREATE TABLE login_attempts (
  ip TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  since INTEGER NOT NULL
) STRICT;
