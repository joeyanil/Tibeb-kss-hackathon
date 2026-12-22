-- The topic meter now counts Set 1 and Set 2 together (Set 1 alone is half). Work every saved meter out again.
UPDATE mastery SET pct = CASE
  WHEN (SELECT COUNT(*) FROM questions WHERE lesson_id = mastery.lesson_id) = 0 THEN 0
  WHEN (SELECT COUNT(*) FROM know k JOIN questions q ON q.id = k.question_id WHERE k.user_id = mastery.user_id AND q.lesson_id = mastery.lesson_id AND k.streak >= 2) >= (SELECT COUNT(*) FROM questions WHERE lesson_id = mastery.lesson_id) THEN 100
  ELSE MIN(99, (SELECT COUNT(*) FROM know k JOIN questions q ON q.id = k.question_id WHERE k.user_id = mastery.user_id AND q.lesson_id = mastery.lesson_id AND k.streak >= 2) * 100 / (SELECT COUNT(*) FROM questions WHERE lesson_id = mastery.lesson_id)) END;
