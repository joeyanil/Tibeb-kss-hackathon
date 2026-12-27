# How Tibeb KSS was built with AI

I built Tibeb with GPT and Claude helping me. I decided what to build, checked the results on my phone and sent back what was wrong.

## How a change happened
1. I described what I wanted or what was broken, often with a screenshot.
2. The AI read the existing code, made the change and ran the tests.
3. I tried it on the live site and asked for fixes until it worked.

## Examples of my requests and what came from them
| What I asked | What changed |
|---|---|
| "A student signing up left the page to gmail and when he come back ... the student re starts again" | The sign-up code screen now stays until the code is entered or the email is changed. |
| "An email shouldn't request code for more than 4 in a day." | A quiet daily limit on code emails. |
| "The system needs to remember the old password" | Password reset refuses the current password and the last three. |

## Decisions I made
- Only direct and exam-style questions, no made-up story questions.
- The stage names (Level 1 to Level 4, then Mastery).
- The original site design stays.

## How the work was checked
- Automated tests for practice rules, timed tests, sign-up and safety rules.
- My own testing on a phone, including sign-up and password reset.
- AI review of the work, with each point checked against the code before anything changed.
