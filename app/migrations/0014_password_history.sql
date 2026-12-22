-- the last few passwords of each account, so a reset cannot reuse one (only salted hashes are kept)
CREATE TABLE IF NOT EXISTS password_history (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, pass_hash TEXT NOT NULL, pass_salt TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_pwhist_user ON password_history (user_id);
