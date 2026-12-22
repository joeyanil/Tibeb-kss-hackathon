-- Teachers now also confirm their email with a 6-digit code before their account is made (purpose 'teacher').
-- SQLite cannot change a CHECK in place, so the table is rebuilt with the new allowed value and the rows are copied over.
CREATE TABLE email_codes_new (
  email      TEXT NOT NULL,
  purpose    TEXT NOT NULL CHECK (purpose IN ('join','reset','teacher')),
  code_hash  TEXT NOT NULL,
  pass_hash  TEXT,
  pass_salt  TEXT,
  tries      INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (email, purpose)
);
INSERT INTO email_codes_new (email, purpose, code_hash, pass_hash, pass_salt, tries, expires_at)
  SELECT email, purpose, code_hash, pass_hash, pass_salt, tries, expires_at FROM email_codes;
DROP TABLE email_codes;
ALTER TABLE email_codes_new RENAME TO email_codes;
