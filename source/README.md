# Tibeb KSS: source code review copy

(c) 2026 Joey Anley. All rights reserved. For hackathon judging only. See [`../LICENSE`](../LICENSE) and [`../JUDGING-NOTICE.md`](../JUDGING-NOTICE.md).

This folder is a **trimmed copy** of the production code, chosen to show the parts that make Tibeb different. It is **not runnable on its own**: files that other code depends on are left out on purpose.

## Included

| Path | What it shows |
|---|---|
| `src/worker/ai/` | The AI lesson pipeline, prompts and brief, provider fallback (Groq, Gemini, Workers AI), file reading, and study notes |
| `src/worker/routes/lessons.js` | Teacher upload, review, and publish |
| `src/worker/routes/student.js` | Practice rounds and the mastery meter |
| `src/worker/routes/tests.js` | Timed tests with server-kept time |
| `src/worker/routes/insights.js` | Teacher insights from counted facts |
| `public/js/` | Student practice, progress, tests, teacher upload and review, and insights screens |
| `test/unit.mjs` | Example automated tests |
| `docs/AI.md` | How the AI is used and what the server checks |

## Left out, and why

Sign-in and account code, the owner area, email sending, database files, settings and deployment configuration, styles, and the full end-to-end tests. They protect live student and teacher data, or they are not needed to judge the idea.
