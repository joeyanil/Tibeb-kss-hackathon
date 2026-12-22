-- 6-digit codes sent by email: to finish signing up, or to reset a password. One open code per address and purpose.
CREATE TABLE email_codes (
  email      TEXT NOT NULL,
  purpose    TEXT NOT NULL CHECK (purpose IN ('join','reset')),
  code_hash  TEXT NOT NULL,
  pass_hash  TEXT,                 -- join only: the password chosen, kept until the code is confirmed
  pass_salt  TEXT,
  tries      INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (email, purpose)
);
