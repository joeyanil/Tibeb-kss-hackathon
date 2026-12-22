-- Photos of lesson pages wait here only until the AI has read the text off them, then each row is deleted.
CREATE TABLE IF NOT EXISTS lesson_images (
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  idx INTEGER NOT NULL,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY (lesson_id, idx)
);
