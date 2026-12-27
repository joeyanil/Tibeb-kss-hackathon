# Deployment guide

Three ways to run Tibeb KSS, from quickest to most complete.

| Goal | Time | Needs |
|---|---|---|
| [1. Try it on your computer](#1-try-it-on-your-computer) | 2 minutes | Node.js 22.12+ |
| [2. Run it locally with real AI](#2-run-locally-with-real-ai) | 5 minutes | A free Groq or Gemini key |
| [3. Host it on your own Cloudflare account](#3-host-it-on-your-own-cloudflare-account) | 15 minutes | A free Cloudflare account |

## How it is built

```
Browser (phone or computer)
        |
        v
Cloudflare Worker  ── serves the website (public/) and the API (/api/*)
        |
        +── D1 database (SQLite)          students, lessons, questions, progress
        +── AI providers, tried in order   strongest model first: Gemini → Groq → Cloudflare
        +── Email (optional)               Brevo
```

Locally, `wrangler dev` runs the same Worker and a SQLite file on your disk. Nothing leaves your computer.

## 1. Try it on your computer

```bash
cd app
npm install
npm run demo
```

The terminal shows setup progress (database, server, demo data), then a dashboard with your link and the demo accounts. Stop with **Q**. Your data is kept in `.wrangler/demo-state`; reset it with **R** in the dashboard or `npm run demo:reset`.

## 2. Run locally with real AI

1. Get a free key from [console.groq.com](https://console.groq.com) and/or [aistudio.google.com](https://aistudio.google.com).
2. Copy `.dev.vars.example` to `.dev.vars` and fill in the key(s). This file is git-ignored.
3. Run `npm run demo:reset`. The dashboard shows "real AI" when a key is found.

## 3. Host it on your own Cloudflare account

Everything below fits in the free plans.

**1. Install and sign in**

```bash
cd app
npm install
npx wrangler login
```

**2. Create the database**

```bash
npx wrangler d1 create tibeb-kss
```

Copy the `database_id` it prints into `wrangler.jsonc`, replacing `PASTE-YOUR-D1-DATABASE-ID`.

**3. Create the tables**

```bash
npm run db:remote
```

**4. Deploy**

```bash
npm run deploy
```

Wrangler prints your address, like `https://tibeb-kss.<your-name>.workers.dev`.

**5. Add the secrets** (the app needs the owner account before the first visit)

```bash
npx wrangler secret put OWNER_EMAIL
npx wrangler secret put OWNER_PASSWORD
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

**6. Sign in**

Open your address and sign in with the owner email and password. In the owner area, create an invite link, open it, and sign up as a teacher. Students need no account.

### Configuration reference

| Name | Where | Needed | What it does |
|---|---|---|---|
| `OWNER_EMAIL`, `OWNER_PASSWORD` | secret | yes | The owner account, created on the first request. Use a strong password |
| `GROQ_API_KEY` | secret | yes | Main AI. `GROQ_API_KEY_2` adds a second key |
| `GEMINI_API_KEY` | secret | recommended | Backup AI that also reads photos |
| `BREVO_API_KEY` | secret | optional | Sends real emails. Without it, accounts are confirmed automatically and password reset by email is off |
| `GOOGLE_CLIENT_ID` | secret | optional | Shows "Continue with Google" |
| `SCHOOL_NAME`, `SCHOOL_SHORT` | `wrangler.jsonc` vars | yes | Shown in the app |
| `MAIL_FROM` | `wrangler.jsonc` vars | with Brevo | Sender address, verified in Brevo |
| `AI_CHAIN` | `wrangler.jsonc` vars or the dashboard | no | Models to try, strongest first (`provider:model`, comma separated) |
| `AI_STUB` | local only | no | Use the built-in sample writer. Never set in production |

### Deploy from GitHub on every push

In the Cloudflare dashboard: **Workers & Pages → Create → Import a repository**. Set **Root directory** to `app`, leave the build command empty, and set the deploy command to `npx wrangler deploy`.

### Your own domain

Add it under **Worker → Settings → Domains & Routes**. Then update the address in `public/index.html` (canonical link, `og:url`, structured data), `public/robots.txt`, `public/sitemap.xml` and `public/.well-known/security.txt`.

### Updating

```bash
git pull          # or run the one-line installer again
npm install
npm run db:remote # applies any new tables
npm run deploy
```

### Backups

```bash
npx wrangler d1 export tibeb-kss --remote --output backup.sql
```

## Security checklist

- Change the owner password from anything you tested with. The demo passwords are public.
- Never commit `.dev.vars` or paste secrets into `wrangler.jsonc`.
- Rotate an API key if it ever appears in a screenshot, chat or log.
- Tell your users what data the app keeps. Class summaries use counts only, and no student names are sent to the AI.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Node.js 22.12 or newer is needed` | Install the LTS version from [nodejs.org](https://nodejs.org) |
| Port 8787 is busy | The demo picks the next free port by itself. Or run `PORT=9000 npm run demo` |
| First start is slow | The first start prepares the local runtime and can take up to a minute |
| The terminal shows odd symbols | Use a modern terminal (Windows Terminal, macOS Terminal, iTerm2, any Linux terminal) |
| `npm install` fails behind a school or company proxy | Set the proxy with `npm config set proxy http://host:port` and try again |
| Demo data looks wrong | Press **R** in the dashboard, or run `npm run demo:reset` |
| Teacher questions look simple | That is the built-in sample writer. Add an AI key for real questions (section 2) |
