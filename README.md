<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="art/header-dark.svg">
  <img alt="Tibeb KSS banner" src="art/header-light.svg" width="100%" style="max-width:100%;height:auto">
</picture>

<br><br>

<a href="https://tibeb.kssedu.workers.dev"><img src="https://img.shields.io/badge/LIVE_SITE-tibeb.kssedu.workers.dev-22C55E?style=for-the-badge&logo=cloudflare&logoColor=white&labelColor=0B1020" alt="Live site"></a>
<a href="docs/Tibeb%20KSS%20-%20Proposal.pdf"><img src="https://img.shields.io/badge/PROPOSAL-PDF-8B5CF6?style=for-the-badge&logo=adobeacrobatreader&logoColor=white&labelColor=0B1020" alt="Proposal PDF"></a>
<a href="docs/Tibeb%20KSS%20-%20Presentation.pptx"><img src="https://img.shields.io/badge/PRESENTATION-PPTX-38BDF8?style=for-the-badge&logo=microsoftpowerpoint&logoColor=white&labelColor=0B1020" alt="Presentation"></a>

</div>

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

This repo holds the **project documentation, proposal, and presentation** for hackathon judges and the school's pilot review, plus a trimmed **source code review copy** in [`/source`](source/). The review copy leaves out sign-in, the owner area, database files and settings to protect student and teacher data, and it is not meant to be run. The full production code stays in a private repository while the school pilot is live, and the app itself is fully functional and public at the live link above. All code is © 2026 Joey Anley, all rights reserved, shared for judging only. See [LICENSE](LICENSE) and [JUDGING-NOTICE.md](JUDGING-NOTICE.md).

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
