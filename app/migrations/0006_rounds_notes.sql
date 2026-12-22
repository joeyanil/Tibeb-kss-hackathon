-- Set 1 = the questions the teacher reviews + the same number of hidden "extra" questions that go deeper into the same ideas.
-- Set 2 = a different wording of every Set 1 question (twin_of). Mastery now means "answered right when asked in a round".
ALTER TABLE questions ADD COLUMN extra INTEGER NOT NULL DEFAULT 0;      -- 1 = hidden extra question of Set 1
ALTER TABLE questions ADD COLUMN extra_of TEXT;                          -- the teacher's question this extra goes deeper on
CREATE INDEX idx_questions_extra ON questions(extra_of);
-- old streak scores mean nothing under the new rules: everyone starts fresh
DELETE FROM know;
DELETE FROM mastery;
-- best streak and best times
ALTER TABLE users ADD COLUMN best_streak INTEGER NOT NULL DEFAULT 0;
CREATE TABLE pstats (
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  cur       INTEGER NOT NULL DEFAULT 0,       -- right answers in a row right now
  best_streak INTEGER NOT NULL DEFAULT 0,
  a_ms      INTEGER,                          -- fastest full round of Set 1 (milliseconds)
  b_ms      INTEGER,                          -- fastest full round of Set 2
  PRIMARY KEY (user_id, lesson_id)
);
-- the study note the AI writes for students from a lesson
CREATE TABLE notes (
  lesson_id  TEXT PRIMARY KEY REFERENCES lessons(id) ON DELETE CASCADE,
  state      TEXT NOT NULL DEFAULT 'writing' CHECK (state IN ('writing','ready','failed')),
  plan       TEXT NOT NULL DEFAULT '[]',      -- JSON: the ideas, one section each
  sections   TEXT NOT NULL DEFAULT '[]',      -- JSON: finished sections
  body       TEXT,                            -- JSON: the finished note
  tries      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
-- a practice round has a deadline and belongs to Set 1 or Set 2
ALTER TABLE served ADD COLUMN due INTEGER;
ALTER TABLE served ADD COLUMN set_k TEXT;
