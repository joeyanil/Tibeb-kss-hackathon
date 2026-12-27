# Tibeb KSS: the app

The full platform: website, API, database migrations, AI lesson pipeline, tests and demo data. It runs on **Cloudflare Workers** with **D1** (SQLite). Locally, the same code runs on your own computer with no cloud account.

## Run it on your computer

Needs [Node.js 22.12+](https://nodejs.org).

```bash
npm install
npm run demo
```

A full-screen dashboard shows setup progress, then your link, the demo accounts and a live activity feed. Keys: **O** open the browser, **L** server log, **R** reset demo data, **Q** quit.

| Command | What it does |
|---|---|
| `npm run demo` | Start the app with demo accounts and data (your data is kept) |
| `npm run demo:reset` | Start from a clean slate |
| `npm test` | Unit tests, then the full end-to-end test on a temporary local server |
| `npm run deploy` | Deploy to your own Cloudflare account (see [DEPLOY.md](DEPLOY.md)) |

Options for `npm run demo -- <option>`: `--no-open` (do not open the browser), `--lan` (also reachable from phones on the same Wi-Fi).

## Demo accounts (local only)

| Role | Sign in |
|---|---|
| Student | No account. Tap **Continue as a guest**, then pick Grade 9 and Section A or B |
| Teacher | Tap **Log in with email**: `teacher@tibeb.demo` / `Demo-Teacher-2026!` |
| Owner | Tap **Log in with email**: `owner@tibeb.demo` / `Demo-Owner-2026!` |

Sample lesson files to upload as the teacher are in [`demo-files/`](demo-files/): three text lessons and one PDF.

## About the demo AI

Locally the app answers with a built-in sample writer, so the whole flow works offline with no keys. It writes simple questions from the lesson's own sentences. The live platform uses real AI (Groq, Gemini and Cloudflare Workers AI). To try real AI locally, copy `.dev.vars.example` to `.dev.vars` and add a free key.

## Full guide

[DEPLOY.md](DEPLOY.md) covers deploying to your own Cloudflare account, configuration, updating, backups and troubleshooting.
