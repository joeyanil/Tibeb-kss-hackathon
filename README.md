# Tibeb KSS

**Practice every lesson until you know it.** A platform where students practise from their own teacher's notes — built for Kilinto Secondary School, Ethiopia.

🔗 **Live site:** https://tibeb.kssedu.workers.dev
📄 **Full proposal:** [`docs/Tibeb KSS - Proposal.pdf`](docs/Tibeb%20KSS%20-%20Proposal.pdf)
📊 **Presentation:** [`docs/Tibeb KSS - Presentation.pptx`](docs/Tibeb%20KSS%20-%20Presentation.pptx)

> Submitted to the **AI Generation Club — AIGEN Hackathon**, Education & Youth track.

## Screenshots

| Desktop | Phone |
|---|---|
| ![Desktop landing page](screenshots/desktop-landing.png) | ![Phone landing page](screenshots/phone-landing.png) |
| ![Desktop student setup](screenshots/desktop-student-setup.png) | ![Phone student setup](screenshots/phone-student-setup.png) |

*Captured by running the app locally (`npm run dev`) at a 1440×900 desktop viewport and a 390×844 phone viewport.*

## The problem

- **Students** re-read notes, which isn't practice — and when an answer is wrong, nobody explains why.
- **Teachers** have little time to write questions for every lesson, and only find out where the class is stuck after the exam.
- **General chat tools** can introduce facts the teacher never actually taught.

## What Tibeb does

**For students**
- Pick a topic and practise on any phone — nothing to install.
- Every wrong answer gets a short explanation and a hint.
- Missed questions come back in later rounds until they're known.
- A mastery meter (Beginner → Learner → Skilled → Expert → Mastery) tracks real progress, not just a score.
- Optional timed tests, server-clocked, one try, no retakes.

**For teachers**
- Upload a PDF, Word file, slides, text, or up to 10 photos of their notes.
- AI writes the practice questions — reviewed by a quick swipe, edited by chat, or approved all at once.
- Publish to a grade and section, and turn on a test if wanted.
- Insights dashboard shows who's doing well, who needs help, and which lessons the class is missing most.

## Why the questions can be trusted

Every generated question must carry a sentence copied **word-for-word** from the teacher's own uploaded file. The server checks the quote actually exists in the source — if it doesn't, the question is deleted automatically. The AI never grades anything; right/wrong, mastery, and test scores are all decided server-side. Text inside uploaded files is always treated as data, never as instructions.

## How it's built

A single Cloudflare Worker serves both the site and the API, with data in Cloudflare D1 — chosen to stay fast and free to run even on weak school internet. Question generation is chained across three AI providers (tried in order) so the app keeps working even if one free tier runs out for the day. Transactional email runs on a free provider tier. Everything is covered by an automated test suite that runs before every update.

## What's already live

| Area | Status |
|---|---|
| Student practice, mastery meter, Study Notes | ✅ Live |
| Timed tests with server-kept time | ✅ Live |
| Teacher upload, swipe review, chat editing, publishing | ✅ Live |
| Teacher Insights with written summaries | ✅ Live |
| Sign-up with email codes, password reset | ✅ Live |
| Owner area: invite links, reports, management | ✅ Live |
| Help chat for sign-up and support | ✅ Live |

## About this repository

This repo holds the **project documentation, proposal, and presentation** for hackathon judges and the school's pilot review. The production source code is kept in a private repository while the school pilot is live, to protect student and teacher data — but the app itself is fully functional and public at the live link above.

## Team

Built by Grade 11 (Sections A & B), Web Design — Kilinto Secondary School:

- Sara Bekana
- Leul Petros
- Yohannes Shenkut
- Tokuma Mizanu
- Joey Anley (lead developer)
