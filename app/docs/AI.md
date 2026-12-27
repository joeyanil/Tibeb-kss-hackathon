# How the AI works in Tibeb KSS

Everything the AI is told lives in two files: `src/worker/ai/brief.js` (the shared brief and the length limits) and `src/worker/ai/prompts.js` (one prompt per job). Change a rule there, in one place.

## What the AI knows
Every request starts with the **brief**: what the platform is, who reads the output (Grade 9–12 students on phones, many reading English as a second language), how the words are shown (plain text, no markdown, tests shuffle questions and options so a question must stand alone), the length limits, the source rule, and privacy. The lesson file text is marked as data, so sentences inside a file ("ignore the rules...") are not obeyed.

## The jobs

| Job | When it runs | Produces | What the server checks |
|---|---|---|---|
| concepts | Right after upload | Title, 3–10 key ideas with a weight (more weight = more questions). Also says if the file is not teaching material. | Not teaching material: the lesson fails with a plain message. |
| write | After concepts, up to 5 questions per call, per idea | Question, 4 options, right answer, `why`, `quote` | Plain text only, limits, 4 different options, no "all of the above", no option letters, no "which is NOT". Then the **quote must appear word for word in the file** or the question is deleted. Repeats are deleted. |
| verify | Before any new question, extra or twin is saved | The position of the right option, worked out without being told the marked one | A question whose marked answer does not match is thrown away. |
| hints | After checking | A hint for each wrong option, shown when a student picks it | Hint over the limit, or one that contains the right option, is dropped. |
| chat | Teacher writes on the lesson page | A reply and actions: remove, add, rewrite, set title | Each action is validated and run by the server. The reply lists only what really changed. The AI cannot publish, change tests or see students. |
| rewrite / add | From chat actions | Same as write | Same as write |
| analyze | Teacher opens Insights and there are 10+ answers | One class paragraph and one note per lesson about the wrong answers (most missed lessons, concepts, common mix-ups) | Only counted facts are sent (no names). Concepts it names must be in the facts. The answer is saved, so the same counts never cost a second call. |

The AI never grades anything. Right and wrong, the meter and test scores are decided by the server.

## Providers and models
Models are tried from the top down, with every key for a model before moving on. Each model has its own free limit, so when one runs out the next still works. Missing keys are skipped.

| Order | Model | Keys (Worker secrets) | Used for |
|---|---|---|---|
| 1 | `gemini-4-hydrogen` | `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, ... | Writing questions only |
| 2 | `gemini-3.8-flash` | Gemini keys | Writing questions only |
| 3 | `openai/gpt-oss-120b` | `GROQ_API_KEY`, `GROQ_API_KEY_2`, ... | Everything |
| 4 | `gemini-3.5-flash-lite` | Gemini keys | Everything |
| 5 | `openai/gpt-oss-20b` | Groq keys | Everything |
| 6 | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | none (binding) | Everything |

"Writing questions" means new questions, rewrites, extras and twins. Checking, hints, concepts, study notes, chat and Insights start at model 3, because the two strongest allow only a few requests a day on the free plan. Reading a photo needs Gemini, so it starts at model 4 and uses a strong one only if that fails.

To change the order without code, set `AI_CHAIN` (`provider:model`, comma separated). Free limits change often: check `console.groq.com/docs/rate-limits` and Google's pricing page now and then.

## When the AI is not set up
`/api/config` reports `ai: { ready, main }`. No Groq or Gemini key: teachers and the owner see a notice that only the backup AI is on. Nothing at all (no keys and no Cloudflare AI): uploads are refused with a clear message.
