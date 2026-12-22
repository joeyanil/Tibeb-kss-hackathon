-- Reports from students and teachers: the owner reads them and marks them fixed.
ALTER TABLE feedback ADD COLUMN status TEXT NOT NULL DEFAULT 'new';      -- new | seen | fixed
ALTER TABLE feedback ADD COLUMN ua TEXT;                                  -- phone / browser, so a developer can reproduce it
ALTER TABLE feedback ADD COLUMN role TEXT;                                -- student | teacher | owner | visitor (kept even if the account is deleted)
CREATE INDEX idx_feedback_status ON feedback(status, at DESC);
