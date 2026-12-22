-- A guest phone keeps a secret so "Continue as a guest" can bring the same student back after a log out.
-- Only the hash is stored here.
ALTER TABLE users ADD COLUMN resume_hash TEXT;
