-- every practice answer remembers which exact question it was and which try it was (1 = first time asked), so Insights can see repeated mistakes
ALTER TABLE answers ADD COLUMN qid TEXT;
ALTER TABLE answers ADD COLUMN attempt INTEGER NOT NULL DEFAULT 1;
CREATE INDEX idx_answers_attempt ON answers(user_id, qid);
