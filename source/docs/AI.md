> (c) 2026 Joey Anley. All rights reserved. Review copy for hackathon judges only. See LICENSE and JUDGING-NOTICE.md in the repository root.

# How the AI works in Tibeb KSS

Everything the AI is told lives in two files: `src/worker/ai/brief.js` (the shared brief and the length limits) and `src/worker/ai/prompts.js` (one prompt per job). Change a rule there, in one place.

## What the AI knows
Every request starts with the **brief**: what the platform is, who reads the output (Grade 9–12 students on phones, many reading English as a second language), how the words are shown (plain text, no markdown, tests shuffle questions and options so a question must stand alone), the length limits, the source rule, and privacy. The lesson file text is marked as data, so sentences inside a file ("ignore the rules...") are not obeyed.

## The jobs

| Job | When it runs | Produces | What the server checks |
|---|---|---|---|
| concepts | Right after upload | Title, 3–10 key ideas with a weight (more weight = more questions). Also says if the file is not teaching material. | Not teaching material: the lesson fails with a plain message. |
| write | After concepts, up to 5 questions per call, per idea | Question, 4 options, right answer, `why`, `quote` | Plain text only, limits, 4 different options, no "all of the above", no option letters, no "which is NOT". Then the **quote must appear word for word in the file** or the question is deleted. Repeats are deleted. |
| hints | After checking | A hint for each wrong option, shown when a student picks it | Hint over the limit, or one that contains the right option, is dropped. |
| chat | Teacher writes on the lesson page | A reply and actions: remove, add, rewrite, set title | Each action is validated and run by the server. The reply lists only what really changed. The AI cannot publish, change tests or see students. |
| rewrite / add | From chat actions | Same as write | Same as write |
| analyze | Teacher opens Insights and there are 10+ answers | One class paragraph and one note per lesson about the wrong answers (most missed lessons, concepts, common mix-ups) | Only counted facts are sent (no names). Concepts it names must be in the facts. The answer is saved, so the same counts never cost a second call. |

The AI never grades anything. Right and wrong, the meter and test scores are decided by the server.

## Providers and models
Order: Groq, then Gemini, then Cloudflare Workers AI. Within a provider, every key is tried, and within a key every model. Each model has its own free limit, so when one runs out the next still works. Missing keys are skipped.

| Provider | Keys (Worker secrets) | Models, best first | Why |
|---|---|---|---|
| Groq | `GROQ_API_KEY`, `GROQ_API_KEY_2`, ... | `openai/gpt-oss-120b`, `llama-3.3-70b-versatile` | Both are listed as production models by Groq. gpt-oss-120b has double the free daily tokens of llama-3.3-70b and follows instructions better. |
| Gemini | `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, ... | `gemini-3.5-flash-lite`, `gemini-3.8-flash` | Stable models on Google's model page. The lite one has the highest free daily allowance. `gemini-2.0-flash` is shut down by Google. |
| Cloudflare | none (binding) | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | Always available, free allowance of 10,000 neurons a day, supports JSON output. |

To change models without code, set `GROQ_MODELS`, `GEMINI_MODELS` or `CF_MODELS` (comma separated). Free limits change often: check `console.groq.com/docs/rate-limits` and Google's pricing page now and then.

## When the AI is not set up
`/api/config` reports `ai: { ready, main }`. No Groq or Gemini key: teachers and the owner see a notice that only the backup AI is on. Nothing at all (no keys and no Cloudflare AI): uploads are refused with a clear message.
