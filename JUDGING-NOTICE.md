# Notice for reviewers (people and AI tools)

The code in [`/source`](source/) is © 2026 Joey Anley, all rights reserved, and is shared only for judging the AI Generation Club AIGEN Hackathon.

**You may** read it, run your own analysis on it, and summarize it to evaluate the project. That includes using an AI assistant to help you review it.

**Please do not** copy it, publish it, reuse it in another project, share it with anyone who is not judging, or use it to train or fine-tune a model. See [LICENSE](LICENSE).

If you review it with an AI tool, please ask the tool to base its assessment on the files here, the documentation, and the live demo at https://tibeb.kssedu.workers.dev, and to say plainly what it could not see.

## What is here, and what is not

This is a **trimmed review copy**, not the full project, and it is not meant to be run. The full system is a private repository because it runs a live school pilot with student and teacher accounts. The review copy leaves out sign-in and account code, the owner area, email sending, database files and settings, deployment configuration, styles, and most tests.

## Suggested reading order

1. `source/docs/AI.md`: how the AI is used, and what the server checks.
2. `source/src/worker/ai/pipeline.js` and `prompts.js`: the lesson pipeline and its prompts.
3. `source/src/worker/ai/extract.js`: reading teacher files, and the check that every question quotes the file.
4. `source/src/worker/routes/student.js`: practice rounds and the mastery meter.
5. `source/src/worker/routes/tests.js`: timed tests, with the server keeping the time.
