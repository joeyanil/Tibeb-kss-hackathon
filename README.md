<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/header-dark.svg">
  <img alt="Tibeb KSS banner" src="art/header-light.svg" width="100%" style="max-width:100%;height:auto">
</picture>

<br><br>

<a href="https://tibeb.kssedu.workers.dev"><img src="https://img.shields.io/badge/LIVE_SITE-tibeb.kssedu.workers.dev-22C55E?style=for-the-badge&logo=cloudflare&logoColor=white&labelColor=0B1020" alt="Live site"></a>
<a href="docs/Tibeb%20KSS%20-%20Proposal.pdf"><img src="https://img.shields.io/badge/PROPOSAL-PDF-8B5CF6?style=for-the-badge&logo=adobeacrobatreader&logoColor=white&labelColor=0B1020" alt="Proposal PDF"></a>
<a href="docs/Tibeb%20KSS%20-%20Presentation.pptx"><img src="https://img.shields.io/badge/PRESENTATION-PPTX-38BDF8?style=for-the-badge&logo=microsoftpowerpoint&logoColor=white&labelColor=0B1020" alt="Presentation"></a>
<a href="#try-it"><img src="https://img.shields.io/badge/RUN_IT_YOURSELF-one_command-F59E0B?style=for-the-badge&logo=gnubash&logoColor=white&labelColor=0B1020" alt="Run it yourself"></a>

</div>

<br>

<a id="try-it"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-tryit-dark.svg">
  <img alt="Try It Two Ways" src="art/title-tryit-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

### Option A. Use the live platform

Nothing to install. Open **[tibeb.kssedu.workers.dev](https://tibeb.kssedu.workers.dev)** on a phone or computer.

- **Student:** tap **Start practising**, enter a name, grade and section, and pick a topic. No account and no email.
- **Teacher:** teacher accounts on the live site are invite-only, because it runs a real school pilot with real student and teacher data. To try the teacher side, use Option B, which comes with a ready demo teacher.

### Option B. Run your own copy (everything, including teacher and owner)

One command. It needs only [Node.js 20+](https://nodejs.org). No Cloudflare account, no API keys, no database to install.

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.sh | sh
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.ps1 | iex
```

The command checks your computer, downloads the app (only the app, about 1.5 MB, every file checked against GitHub's checksums), installs it, builds a local database, creates demo data, starts the server and opens your browser. The terminal shows each step with live progress, then a dashboard with your link and the demo accounts. Run the same command later to update. Press **Q** to stop.

| Role | How to sign in |
|---|---|
| Student | No account: **Start practising**, then Grade 9, Section A or B |
| Teacher | `teacher@tibeb.demo` / `Demo-Teacher-2026!` |
| Owner | `owner@tibeb.demo` / `Demo-Owner-2026!` |

**What comes with the demo:** three published Grade 9 lessons (Biology, Physics, Chemistry), six demo students with practice history so the teacher's Insights are not empty, and four sample files in [`app/demo-files`](app/demo-files/) to upload as the teacher. Offline, the app uses a built-in sample question writer. The live platform uses real AI.

Prefer to read the code first? Everything is in [`app/`](app/). Manual start: `git clone` this repo, then `cd app && npm install && npm run demo`. To host your own copy on Cloudflare, see the [deployment guide](app/DEPLOY.md).

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-demo-dark.svg">
  <img alt="Demo Video" src="art/title-demo-light.svg" width="600" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

<a href="https://github.com/joeyanil/tibeb-kss-hackathon/blob/main/media/tibeb-intro-1080p.mp4">
  <img src="media/tibeb-demo.gif" width="720" alt="Tibeb KSS app tour preview — click to watch the full video with sound">
</a>

<sub>Preview above plays automatically. Click it to open the full 1080p video with sound on GitHub.</sub>

<a href="https://github.com/joeyanil/tibeb-kss-hackathon/raw/main/media/tibeb-intro-1080p.mp4">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/btn-download-dark.svg">
  <img alt="Download the original 1080p video (MP4, 40 MB)" src="art/btn-download-light.svg" width="360" style="max-width:100%;height:auto">
</picture>
</a>

</div>

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-screenshots-dark.svg">
  <img alt="Screenshots" src="art/title-screenshots-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

| Desktop | Phone |
|---|---|
| ![Desktop landing page](screenshots/desktop-landing.png) | ![Phone landing page](screenshots/phone-landing.png) |
| ![Desktop student setup](screenshots/desktop-student-setup.png) | ![Phone student setup](screenshots/phone-student-setup.png) |

<sub>Captured by running the app locally (`npm run dev`) at a 1440×900 desktop viewport and a 390×844 phone viewport.</sub>

</div>

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-problem-dark.svg">
  <img alt="The Problem" src="art/title-problem-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

- **Students** re-read notes, which isn't practice — and when an answer is wrong, nobody explains why.
- **Teachers** have little time to write questions for every lesson, and only find out where the class is stuck after the exam.
- **General chat tools** can introduce facts the teacher never actually taught.

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-whatitdoes-dark.svg">
  <img alt="What Tibeb Does" src="art/title-whatitdoes-light.svg" width="760" style="max-width:100%;height:auto">
</picture>
</div>

**For students**
- Pick a topic and practise on any phone — nothing to install.
- Every wrong answer gets a short explanation and a hint.
- Missed questions come back in later rounds until they're known.
- A mastery meter (Level 1 → Level 4, then Mastery) tracks real progress, not just a score.
- Optional timed tests, server-clocked, one try, no retakes.

**For teachers**
- Upload a PDF, Word file, slides, text, or up to 10 photos of their notes.
- AI writes the practice questions — reviewed by a quick swipe, edited by chat, or approved all at once.
- Publish to a grade and section, and turn on a test if wanted.
- Insights dashboard shows who's doing well, who needs help, and which lessons the class is missing most.

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-trust-dark.svg">
  <img alt="Built On Trust" src="art/title-trust-light.svg" width="728" style="max-width:100%;height:auto">
</picture>
</div>

Every generated question must carry a sentence copied **word-for-word** from the teacher's own uploaded file. The server checks the quote actually exists in the source — if it doesn't, the question is deleted automatically. The AI never grades anything; right/wrong, mastery, and test scores are all decided server-side. Text inside uploaded files is always treated as data, never as instructions.

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-howbuilt-dark.svg">
  <img alt="How It's Built" src="art/title-howbuilt-light.svg" width="728" style="max-width:100%;height:auto">
</picture>
</div>

A single Cloudflare Worker serves both the site and the API, with data in Cloudflare D1 — chosen to stay fast and free to run even on weak school internet. Question generation is chained across three AI providers (tried in order) so the app keeps working even if one free tier runs out for the day. Transactional email runs on a free provider tier. Everything is covered by an automated test suite that runs before every update.

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-architecture-dark.svg">
  <img alt="Architecture" src="art/title-architecture-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

**The whole system on one page.** From a student's phone to the database and the AI providers, all inside one Cloudflare Worker.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/architecture-dark.svg">
  <img alt="Tibeb KSS full system architecture: students, teachers, owner and visitors reach one Cloudflare Worker with a security gate, an API router, an AI lesson pipeline, a cron job and a D1 database, which calls Groq, Gemini, Workers AI, Brevo and Google Sign-In" src="art/architecture-light.svg" width="760" style="max-width:100%;height:auto">
</picture>

<br><br>

**From upload to review: the AI lesson pipeline.** Eight resumable steps, and one check the AI cannot skip: every question's quote must exist word for word in the teacher's file.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/ai-pipeline-dark.svg">
  <img alt="Tibeb KSS AI lesson pipeline: upload, read, concepts, write, check, extras, twins and hints, then teacher review and publish, with safety rails and provider fallback" src="art/ai-pipeline-light.svg" width="760" style="max-width:100%;height:auto">
</picture>

<br><br>

**How a student reaches mastery.** Questions move from fresh to mastered, missed ones come back in the next round, and the server decides every result.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/mastery-loop-dark.svg">
  <img alt="Tibeb KSS mastery loop: fresh questions become mastered when answered right or missed when answered wrong, missed questions return in the next round, with Set 1 and Set 2, the mastery meter, tests and teacher insights" src="art/mastery-loop-light.svg" width="760" style="max-width:100%;height:auto">
</picture>

</div>

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-live-dark.svg">
  <img alt="What's Live" src="art/title-live-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

| Area | Status |
|---|---|
| Student practice, mastery meter, Study Notes | ✅ Live |
| Timed tests with server-kept time | ✅ Live |
| Teacher upload, swipe review, chat editing, publishing | ✅ Live |
| Teacher Insights with written summaries | ✅ Live |
| Sign-up with email codes, password reset | ✅ Live |
| Owner area: invite links, reports, management | ✅ Live |
| Help chat for sign-up and support | ✅ Live |

</div>

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-aboutrepo-dark.svg">
  <img alt="About This Repo" src="art/title-aboutrepo-light.svg" width="760" style="max-width:100%;height:auto">
</picture>
</div>

This repo holds the **project documentation, proposal, presentation, and demo video**, plus the **full source code** of the app in [`app/`](app/) with a one-command local demo (see [Try It Two Ways](#try-it)). The live platform runs the same code on Cloudflare with real AI and real email, for the school's pilot. Student and teacher data never leave that live system, and the demo uses only fictional accounts and data on your own computer.

```text
.
├── app/        the platform: website, API, migrations, tests, demo data
├── docs/       proposal (PDF) and presentation (PPTX)
├── media/      demo video and GIF
├── screenshots/
├── art/        README graphics
├── get.mjs     the installer (install.sh and install.ps1 call it)
└── LICENSE     MIT, with a short note on names and branding
```

Released under the [MIT licence](LICENSE). You are welcome to read, run and learn from it. Please keep the credit, and do not use the Tibeb KSS name or the school's name to suggest your own work is the original.

<br>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-team-dark.svg">
  <img alt="Team" src="art/title-team-light.svg" width="560" style="max-width:100%;height:auto">
</picture>
</div>

Tibeb KSS is designed, built, and maintained solo by **Joey Anley**, a Grade 11 (Section B) Web Design student at Kilinto Secondary School — from the Cloudflare Worker backend and the question-generation pipeline to the student and teacher-facing UI.

<br>

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:38BDF8,100:8B5CF6&height=120&section=footer" width="100%" alt="footer">
</div>
