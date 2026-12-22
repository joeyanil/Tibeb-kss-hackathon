-- Every question has a hidden twin: the same fact, new wording and new choices.
-- twin_of is the id of the original question (NULL on the originals the teacher sees).
ALTER TABLE questions ADD COLUMN twin_of TEXT;
CREATE INDEX idx_questions_twin ON questions(twin_of);
