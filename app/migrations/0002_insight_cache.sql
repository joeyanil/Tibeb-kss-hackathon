-- The AI paragraph on a teacher's Insights page. Made once per set of counts, so the same numbers never cost a second AI call.
CREATE TABLE insight_cache (
  key        TEXT PRIMARY KEY,      -- sha256 of teacher id + the counted facts
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  result     TEXT NOT NULL,         -- {"summary": "...", "lacks": [...]}
  at         INTEGER NOT NULL
);
CREATE INDEX idx_insight_cache_teacher ON insight_cache(teacher_id, at);
