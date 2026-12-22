-- Tibeb^KSS database. D1 (SQLite). One file per change; never edit an applied migration, add a new one.

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('student','teacher','owner')),
  email         TEXT UNIQUE,                 -- null for guest students
  email_verified INTEGER NOT NULL DEFAULT 0,
  pass_hash     TEXT,                        -- PBKDF2 hash. null for Google and guest accounts
  pass_salt     TEXT,
  provider      TEXT NOT NULL DEFAULT 'password' CHECK (provider IN ('password','google','guest')),
  google_sub    TEXT UNIQUE,
  guest_code    TEXT UNIQUE,                 -- the TB-XXXXXX code a student sees
  first_name    TEXT, last_name TEXT, gender TEXT,
  grade         INTEGER, stream TEXT, section TEXT, avatar TEXT,
  teacher_profile TEXT,                      -- JSON: {groups:{"9":{subjects:[{k}],sections:[]}}}
  created_at    INTEGER NOT NULL,
  last_seen     INTEGER
);
CREATE INDEX idx_users_role ON users(role);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,               -- we store only the hash of the cookie value
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

CREATE TABLE auth_tokens (                   -- email confirm and password reset links
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('verify','reset')),
  expires_at INTEGER NOT NULL
);

CREATE TABLE rate_limits (                   -- login lock, "once every 45 seconds", upload and AI limits
  k            TEXT PRIMARY KEY,
  n            INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0,
  at           INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE invites (
  id          TEXT PRIMARY KEY,
  token_hash  TEXT NOT NULL UNIQUE,
  created_by  TEXT NOT NULL REFERENCES users(id),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER,
  used_by     TEXT REFERENCES users(id),
  cancelled_at INTEGER
);

CREATE TABLE lessons (
  id          TEXT PRIMARY KEY,
  teacher_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL DEFAULT '',
  ai_title    INTEGER NOT NULL DEFAULT 0,
  grade       INTEGER NOT NULL,
  stream      TEXT,
  subject_k   TEXT NOT NULL,
  sections    TEXT NOT NULL DEFAULT '[]',    -- JSON array of letters
  note        TEXT,
  file_name   TEXT, file_size INTEGER, file_type TEXT,
  status      TEXT NOT NULL DEFAULT 'generating' CHECK (status IN ('generating','failed','review','published')),
  failure     TEXT,
  count_asked INTEGER NOT NULL DEFAULT 10,
  short       INTEGER NOT NULL DEFAULT 0,
  job         TEXT,                          -- JSON: steps, log, error, lock
  test_size   INTEGER NOT NULL DEFAULT 0,    -- 0 = no test, 10 or 20
  test_at     INTEGER,
  created_at  INTEGER NOT NULL,
  finished_at INTEGER,
  published_at INTEGER
);
CREATE INDEX idx_lessons_teacher ON lessons(teacher_id, created_at DESC);
CREATE INDEX idx_lessons_class ON lessons(status, grade);

CREATE TABLE lesson_text (                   -- the text read from the teacher's file (the AI's only source)
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  idx       INTEGER NOT NULL,
  chunk     TEXT NOT NULL,
  PRIMARY KEY (lesson_id, idx)
);

CREATE TABLE questions (
  id        TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  pos       INTEGER NOT NULL,
  concept   TEXT,
  text      TEXT NOT NULL,
  options   TEXT NOT NULL,                   -- JSON array of 4 strings
  answer    INTEGER NOT NULL,
  why       TEXT NOT NULL,
  quote     TEXT NOT NULL,                   -- the sentence in the file this question comes from
  hints     TEXT,                            -- JSON array of 4 (null for the right option)
  state     TEXT NOT NULL DEFAULT 'new' CHECK (state IN ('new','ok')),
  edited    INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_questions_lesson ON questions(lesson_id, pos);

CREATE TABLE messages (                      -- the teacher <-> AI chat on a lesson
  id        TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  who       TEXT NOT NULL CHECK (who IN ('teacher','ai')),
  text      TEXT NOT NULL,
  acts      TEXT,
  at        INTEGER NOT NULL
);
CREATE INDEX idx_messages_lesson ON messages(lesson_id, at);

-- practice: what each student knows
CREATE TABLE know (
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  streak      INTEGER NOT NULL DEFAULT 0,    -- 0, 1 or 2 (2 = known)
  updated_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, question_id)
);
CREATE TABLE mastery (
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  pct       INTEGER NOT NULL DEFAULT 0,
  sessions  INTEGER NOT NULL DEFAULT 0,
  best      INTEGER NOT NULL DEFAULT 0,
  last_at   INTEGER NOT NULL,
  PRIMARY KEY (user_id, lesson_id)
);
CREATE INDEX idx_mastery_lesson ON mastery(lesson_id, last_at);

CREATE TABLE served (                        -- the option order the student was shown (so the server can check the answer)
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  lesson_id   TEXT NOT NULL,
  question_id TEXT NOT NULL,
  opt_order   TEXT NOT NULL,                 -- JSON: original option index for each shown position
  at          INTEGER NOT NULL,
  logged      INTEGER NOT NULL DEFAULT 0,       -- the first answer to it has been recorded
  correct     INTEGER,                          -- was that first answer right
  applied     INTEGER NOT NULL DEFAULT 0        -- already counted in the meter
);
CREATE INDEX idx_served_at ON served(at);

CREATE TABLE answers (                       -- every answer: the source of Insights
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id   TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('practice','test')),
  correct     INTEGER NOT NULL,
  choice      TEXT,
  at          INTEGER NOT NULL
);
CREATE INDEX idx_answers_lesson ON answers(lesson_id, at);
CREATE INDEX idx_answers_user ON answers(user_id, lesson_id);

CREATE TABLE rounds (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  correct   INTEGER NOT NULL, n INTEGER NOT NULL,
  before_pct INTEGER NOT NULL, after_pct INTEGER NOT NULL,
  at        INTEGER NOT NULL
);

-- tests
CREATE TABLE test_sessions (
  id        TEXT PRIMARY KEY,
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  qs        TEXT NOT NULL,                   -- JSON: [{id, order:[orig option indexes]}] in this student's order
  answers   TEXT NOT NULL DEFAULT '{}',      -- JSON: {questionId: shownPosition}
  flags     TEXT NOT NULL DEFAULT '{}',
  events    TEXT NOT NULL DEFAULT '[]',      -- left-the-page events
  secs      INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  deadline  INTEGER NOT NULL,
  finished_at INTEGER
);
CREATE INDEX idx_tsess_user ON test_sessions(user_id, finished_at);
CREATE TABLE test_results (                  -- one try per student per lesson
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  result    TEXT NOT NULL,                   -- JSON {correct,total,pct,secsUsed,left,at,review:[...]}
  at        INTEGER NOT NULL,
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE feedback (
  id      TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  page    TEXT,
  at      INTEGER NOT NULL
);
