<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/header-dark.svg">
  <img alt="Tibeb KSS banner" src="art/header-light.svg" width="100%" style="max-width:100%;height:auto">
</picture>

<br><br>

<a href="https://tibeb.kssedu.workers.dev"><img src="https://img.shields.io/badge/LIVE_SITE-tibeb.kssedu.workers.dev-22C55E?style=for-the-badge&logo=cloudflare&logoColor=white&labelColor=0B1020" alt="Live site"></a>
<a href="https://youtu.be/dFZxzjPfeCI"><img src="https://img.shields.io/badge/HOW_TO_VIDEO-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white&labelColor=0B1020" alt="How-to video on YouTube"></a>
<a href="#try-it"><img src="https://img.shields.io/badge/RUN_IT_YOURSELF-one_command-F59E0B?style=for-the-badge&logo=gnubash&logoColor=white&labelColor=0B1020" alt="Run it yourself"></a>
<br>
<a href="docs/Tibeb%20KSS%20-%20Proposal.pdf"><img src="https://img.shields.io/badge/PROPOSAL-PDF-8B5CF6?style=for-the-badge&logo=adobeacrobatreader&logoColor=white&labelColor=0B1020" alt="Proposal PDF"></a>
<a href="docs/Tibeb%20KSS%20-%20Presentation.pptx"><img src="https://img.shields.io/badge/PRESENTATION-PPTX-38BDF8?style=for-the-badge&logo=microsoftpowerpoint&logoColor=white&labelColor=0B1020" alt="Presentation"></a>

<br>

<picture><img src="media/tibeb-demo.gif" width="720" alt="A short preview of the Tibeb app"></picture>

<br><br>

<sub><a href="#problem">Why Tibeb</a> · <a href="#helps">How it helps</a> · <a href="#try-it">Try it</a> · <a href="#demo">Videos</a> · <a href="#screenshots">Screenshots</a> · <a href="#how-it-works">Features</a> · <a href="#journey">Built with AI</a> · <a href="#developer">Developer</a></sub>

<br>

<h3>Turn a teacher's lesson into practice students can actually use</h3>

<p>Students often read their notes but do not practise. Teachers rarely have time to write questions for every lesson.<br>
Tibeb KSS takes the teacher's own file, writes checked practice questions from it, and shows the teacher<br>
what the class still finds hard, before the exam.</p>

<p><b>A real school problem, studied at Kilinto Secondary School.</b><br>
Made for the AIGEN Hackathon.</p>

</div>

<br>

<a id="problem"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-problem-dark.svg">
  <img alt="The Problem" src="art/title-problem-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

This project started with everyday revision at **Kilinto Secondary School**. Looking into it, I found four gaps:

| Gap | What it means |
|---|---|
| **Passive revision** | Students read notes again and again, which feels like learning. |
| **Little practice** | There are not enough questions on the exact lesson taught in class. |
| **Late feedback** | The teacher often learns what was not understood only after the exam. |
| **Open AI chatbots** | They can answer with things the teacher never taught. |

**An example.** (Hana is made up to show the problem.)

### Students read, but don't practise

Hana has a biology test on Friday. She reads her notes on cell division three times and feels ready. In the test, she confuses *mitosis* with *meiosis*. She spent time reading, but never checked if she really understood.

### Teachers don't have time to make questions

Her teacher has many students and many lessons to prepare. Writing 20 good questions for every topic takes a long time. So the teacher may not find out what students didn't understand until the exam.

### General chatbots may not match the lesson

If Hana asks a general AI chatbot, it might teach things her teacher hasn't covered, or explain them differently from the class.

<br>

### Why I built it as a website

- **Nothing to install.** It opens on any phone or computer.
- **Light on weak school internet.**
- **Free to run today**, using the free plans of its services, which have daily limits.
- **The teacher stays in charge.** Questions come from the teacher's own file, and the teacher can edit or delete them.

<br>

<a id="helps"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-helps-dark.svg">
  <img alt="How It Helps" src="art/title-helps-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

**From notes to mastery, one lesson from start to finish.**

</div>

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/flow-notes-to-mastery-dark.svg">
  <img alt="1. The teacher uploads the lesson. 2. Tibeb writes questions from it and deletes any without a real source sentence. 3. The teacher checks and publishes. 4. Hana practises on her phone as a guest. 5. Wrong answers are explained and return until correct. 6. A meter shows progress from Level 1 to Mastery. 7. Insights shows the teacher the most missed questions before the exam." src="art/flow-notes-to-mastery-light.svg" width="600" style="max-width:100%;height:auto">
</picture>
</div>

> [!TIP]
> A teacher can also add a **timed test**. Each student gets one try, and the server keeps the time.

<br>

### Where it can be useful

- **Revision before tests and exams**, one lesson at a time.
- **Homework practice** on a phone, with an explanation for every wrong answer.
- **Lesson planning:** the teacher sees which ideas to teach again.
- **Other subjects and schools:** any lesson with written notes can become practice.

The next step is a three-week pilot with two or three teachers.

<br>

<a id="try-it"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-tryit-dark.svg">
  <img alt="How To Try Tibeb" src="art/title-tryit-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

Choose the live website for the quickest look, or run your own copy to see every role.

### Option A. Use the live platform

Nothing to install. Open **[tibeb.kssedu.workers.dev](https://tibeb.kssedu.workers.dev)** on a phone or computer.

- **Student:** tap **Continue as a guest**, enter your name, gender and grade, then pick a topic. No account and no email. You can also sign up for a student account to try the whole process from the start.
- **Teacher:** teacher accounts on the live site are invite-only, because the live site holds real accounts. To try the teacher side, use Option B, which comes with a ready demo teacher.
- **Hackathon judges:** a live teacher login is included in our submission.

### Option B. Run your own copy (everything, including teacher and owner)

One command, about a minute. No Cloudflare account, no API keys, no database to install.

#### Requirements

- **Computer:** Windows 11 (64-bit Intel or AMD; Windows 10 may work), macOS 13.5 or newer, or 64-bit Linux such as Ubuntu 22.04 or newer
- **Internet** for the first run
- **Node.js 22.12 or newer**

No Node.js, or an older one? Run the command for your computer, then continue below.

Windows (PowerShell). Afterwards, close PowerShell and open it again:

```powershell
winget install -e --id OpenJS.NodeJS.24
```

macOS (it asks for your Mac password):

```bash
f=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o 'node-v[0-9.]*\.pkg') && curl -fLo "/tmp/$f" "https://nodejs.org/dist/latest-v24.x/$f" && sudo installer -pkg "/tmp/$f" -target /
```

Linux:

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash && . "$HOME/.nvm/nvm.sh" && nvm install 24
```

If your computer does not meet these, use [Option A](#option-a-use-the-live-platform).

#### Run it

**macOS / Linux**

```bash
curl -fsSL https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.sh | sh
```

**Windows (PowerShell)**

```powershell
irm https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.ps1 | iex
```

**What the command does**

1. Checks your computer (Node.js version, a writable folder).
2. Downloads only the app (about 1.5 MB) and checks every file against GitHub's checksums.
3. Installs the dependencies.
4. Builds a local database on your disk and starts the server on your computer.
5. Creates the demo accounts and demo data.
6. Opens your browser and shows a live dashboard in the terminal.

Run the same command later to update. Press **Q** in the terminal to stop. Your demo data is kept between runs (press **R** in the dashboard to reset it). On Windows, use PowerShell rather than Command Prompt.

**What you will see**

<p align="center"><picture><img src="screenshots/terminal-dashboard.png" width="760" alt="The terminal dashboard: website link, demo accounts, demo data and a live activity feed"></picture></p>

<details>
<summary>The installer and setup screens</summary>
<br>
<p align="center"><picture><img src="screenshots/terminal-install.png" width="760" alt="The installer checking the computer, downloading the app and installing dependencies"></picture></p>
<p align="center"><picture><img src="screenshots/terminal-setup.png" width="760" alt="Setup progress: local database, server and demo data"></picture></p>
</details>

**Sign in on your own copy** (these accounts exist only on your computer)

| Role | How to sign in |
|---|---|
| Student | Tap **Continue as a guest**, then pick Grade 9 and Section A or B |
| Teacher | Tap **Log in with email**: `teacher@tibeb.demo` / `Demo-Teacher-2026!` |
| Owner | Tap **Log in with email**: `owner@tibeb.demo` / `Demo-Owner-2026!` |

**What comes with the demo:** three published Grade 9 lessons (Biology, Physics, Chemistry), six demo students with practice history so the teacher's Insights are not empty, and four sample files in [`app/demo-files`](app/demo-files/) to upload as the teacher.

> [!NOTE]
> On your own copy, email is off (accounts are confirmed automatically) and the AI is a built-in sample question writer, so the questions are simpler. The live platform uses real AI and real email.

Prefer to read the code first? Everything is in [`app/`](app/). If the one-line command is blocked on your network, start it by hand: `git clone` this repo, then `cd app && npm install && npm run demo`. To host your own copy on Cloudflare, see the [deployment guide](app/DEPLOY.md).

<br>

<a id="demo"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-demo-dark.svg">
  <img alt="Demo Video" src="art/title-demo-light.svg" width="600" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

<p><b>Watch on YouTube</b></p>

<a href="https://youtu.be/dFZxzjPfeCI">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/btn-video-howto-dark.svg">
  <img alt="Watch on YouTube: How to use Tibeb (1:40)" src="art/btn-video-howto-light.svg" width="360" style="max-width:100%;height:auto">
</picture>
</a>
<a href="https://youtu.be/hK8WynNKYj0">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/btn-video-intro-dark.svg">
  <img alt="Watch on YouTube: Introducing Tibeb (0:40)" src="art/btn-video-intro-light.svg" width="360" style="max-width:100%;height:auto">
</picture>
</a>

<sub>The how-to video is recorded on a demo copy with sample data and uses an AI voice.</sub>

</div>

<br>

<a id="screenshots"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-screenshots-dark.svg">
  <img alt="Screenshots" src="art/title-screenshots-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

<div align="center">

<table>
<tr>
<td align="center"><picture><img src="screenshots/desktop-landing.png" width="430" alt="Desktop landing page"></picture><br><sub>Landing page, desktop</sub></td>
<td align="center"><picture><img src="screenshots/desktop-student-setup.png" width="430" alt="Desktop student setup"></picture><br><sub>Student setup, desktop</sub></td>
</tr>
<tr>
<td align="center"><picture><img src="screenshots/phone-landing.png" width="210" alt="Phone landing page"></picture><br><sub>Landing page, phone</sub></td>
<td align="center"><picture><img src="screenshots/phone-student-setup.png" width="210" alt="Phone student setup"></picture><br><sub>Student setup, phone</sub></td>
</tr>
</table>

<sub>Captured by running the app locally (<code>npm run demo</code>) at a 1440×900 desktop viewport and a 390×844 phone viewport.</sub>

</div>

</div>

<br>

<a id="how-it-works"></a>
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

<a id="trust"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-trust-dark.svg">
  <img alt="Built On Trust" src="art/title-trust-light.svg" width="728" style="max-width:100%;height:auto">
</picture>
</div>

Every generated question must carry a sentence copied **word-for-word** from the teacher's own uploaded file. The server checks the quote actually exists in the source — if it doesn't, the question is deleted automatically (capitals, spacing and quote marks are ignored when matching). A second AI check then answers each new question without being told the marked answer, and the question is thrown away if the two disagree. AI can still make mistakes, so teachers review and can edit or delete questions. The AI never grades anything; right/wrong, mastery, and test scores are all decided server-side. Text inside uploaded files is always treated as data, never as instructions.

<br>

<a id="built"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-howbuilt-dark.svg">
  <img alt="How It's Built" src="art/title-howbuilt-light.svg" width="728" style="max-width:100%;height:auto">
</picture>
</div>

A single Cloudflare Worker serves both the site and the API, with data in Cloudflare D1 — chosen to stay fast and free to run even on weak school internet. Question generation is chained across three AI providers (tried in order) so the app keeps working even if one free tier runs out for the day. Transactional email runs on a free provider tier. An automated test suite covers the app and runs on GitHub for every change. It uses a built-in sample AI, not the live providers.

<br>

<a id="architecture"></a>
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
  <img alt="Tibeb KSS full system architecture: students, teachers, owner and visitors reach one Cloudflare Worker with a security gate, an API router, an AI lesson pipeline, a cron job and a D1 database, which calls Gemini, Groq, Workers AI, Brevo and Google Sign-In" src="art/architecture-light.svg" width="760" style="max-width:100%;height:auto">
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

<a id="journey"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-journey-dark.svg">
  <img alt="Built In Five Days With AI" src="art/title-journey-light.svg" width="728" style="max-width:100%;height:auto">
</picture>
</div>

I built Tibeb with GPT and Claude helping me.

**Day 1 · The problem and the design**
- Used ChatGPT to study the revision problems at Kilinto Secondary School.
- Planned the technology, database, screens and sign-in.
- Set the main rule: questions must come from the teacher's own material.

**Day 2 · The core**
- Built the server, database, sign-in, teacher uploads and student practice with AI help.
- Created the steps that turn PDF, Word, slides and photos into questions.
- Added practice rounds, mastery tracking and instant explanations.

**Day 3 · The screens**
- Built the student practice screens and feedback.
- Built the teacher's upload, lesson and Insights screens.
- Joined everything into one app for phones and computers.

**Day 4 · Trust and reliability**
- Made the server check that each question's quote really is in the teacher's file.
- Fixed scoring, mastery and unusual cases.
- Chained three AI services, so one reaching its daily limit does not stop the app.

**Day 5 · Polish and launch**
- Improved the design, mastery meter and Insights.
- Reviewed the AI checks, database, security and settings.
- Put the app live on Cloudflare Workers and D1.


<br>

<a id="whats-live"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-live-dark.svg">
  <img alt="What's Live" src="art/title-live-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/live-status-dark.svg">
  <img alt="Live now: Student practice (Mastery meter and Study Notes); Timed tests (Time kept by the server); Teacher lessons (Upload, review, chat edits, publish); Teacher Insights (With written summaries); Accounts (Email codes and password reset); Owner area (Invite links, reports, management); Help chat (For sign-up and support)" src="art/live-status-light.svg" width="600" style="max-width:100%;height:auto">
</picture>

</div>

> [!NOTE]
> On your own copy (Option B), email is off and the AI is a built-in sample writer. Everything else works the same.

<br>

<a id="repo"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-aboutrepo-dark.svg">
  <img alt="About This Repo" src="art/title-aboutrepo-light.svg" width="760" style="max-width:100%;height:auto">
</picture>
</div>

This repo holds the **project documentation, proposal, presentation, and demo video**, plus the **full source code** of the app in [`app/`](app/) with a one-command local demo (see [How to try Tibeb](#try-it)). The live platform runs the same code on Cloudflare with real AI and real email. It is at an early stage. Lesson text is sent to the AI providers to write questions; student names are not. The demo uses only fictional accounts and data on your own computer.

```text
.
├── app/                    the platform
│   ├── public/             website: pages, styles, scripts, images
│   ├── src/worker/         API on Cloudflare Workers
│   │   ├── routes/         sign-in, lessons, practice, tests, insights
│   │   └── ai/             question writing and the source-sentence check
│   ├── migrations/         database tables (Cloudflare D1)
│   ├── test/               automated tests
│   ├── scripts/            local demo and end-to-end test
│   ├── demo-files/         sample lessons to upload
│   ├── docs/AI.md          how the AI is used
│   └── DEPLOY.md           how to host your own copy
├── docs/                   proposal (PDF) and presentation (PPTX)
├── media/                  demo video and GIF
├── screenshots/            app and terminal screenshots
├── art/                    README graphics
├── .github/workflows/      runs the tests on every update
├── get.mjs                 the installer
├── install.sh              one-line install for macOS and Linux
├── install.ps1             one-line install for Windows
└── LICENSE                 MIT License
```

Released under the [MIT License](LICENSE).

<br>

<a id="developer"></a>
<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/title-developer-dark.svg">
  <img alt="Developer" src="art/title-developer-light.svg" width="632" style="max-width:100%;height:auto">
</picture>
</div>

Developed by: **Joey Anley** ([@joeyanil](https://github.com/joeyanil))

<br>

<div align="center">
<picture><img src="https://capsule-render.vercel.app/api?type=waving&color=0:38BDF8,100:8B5CF6&height=120&section=footer" width="100%" alt="footer"></picture>
</div>
