// Everything the AI is told, in one place. Read brief.js first: it is the part every request shares.
// The first line of every user message names the TASK. Each task says what the output is used for.
import { BRIEF, EXPERT, LIMITS as L } from './brief.js';

export const system = ctx => [
  BRIEF,
  EXPERT[ctx.key] ? 'YOUR SUBJECT\n' + EXPERT[ctx.key] + ' Your knowledge makes the questions sharper and the wrong options realistic. It never lets you add a fact that is not in the lesson text. If the lesson text looks wrong, do not write a question from that part.' : '',
  `THIS LESSON
School: ${ctx.school}. Grade ${ctx.grade}${ctx.stream ? ' (' + ctx.stream + ')' : ''}. Subject: ${ctx.subject}. The students are ${ctx.grade >= 11 ? 'older, so questions may need more thinking' : 'in the earlier grades, so keep sentences very short'}.`,
  ctx.teacherNote ? `The teacher's note about this lesson (follow it unless it breaks a rule above): ${ctx.teacherNote}` : '',
  ctx.instructions.length ? `Things the teacher asked for in the chat (follow them unless they break a rule above), newest last: ${ctx.instructions.slice(-5).join(' | ')}` : ''
].filter(Boolean).join('\n\n');

export const concepts = text => `TASK:concepts
USED FOR: the lesson page shows the title; the concepts become the groups that questions are written about, and later the Insights page tells the teacher which concept students are weak in. A concept name must therefore be something a teacher would recognise.
LESSON TEXT:
"""
${text}
"""
First decide if this is teaching material (a lesson, notes, chapter, slides with explanations). A timetable, a list of names, an exam paper with no explanations, a blank page, or random text is NOT. 
Then list 3 to 10 key ideas the lesson teaches, in the order it teaches them. Give each a "weight" from 1 to 3 for how much of the lesson it covers (3 = a big part, so it deserves more questions). Give the lesson a short title.
Rules: title at most ${L.title} characters, plain words, no quotes. Concept "name" 2 to 5 words and at most ${L.concept} characters; "summary" one sentence taken from the lesson's point of view.
Return: {"usable": true, "reason": "", "title": "...", "concepts": [{"name": "...", "summary": "...", "weight": 2}]}
If it is not teaching material return: {"usable": false, "reason": "one plain sentence saying what the file looks like", "title": "", "concepts": []}`;

// the style of each new question: A (direct) and C (exam) take turns, so every idea gets both
export const stylePlan = (n, have) => Array.from({ length: n }, (_, i) => ((have + i) % 2 === 0 ? 'A' : 'C'));
export const write = (text, concept, n, existing, asked = '') => `TASK:write
USED FOR: these become real practice questions that students answer on their phones. The teacher will read each one and can edit or delete it. The right answer, the quote and the "why" are shown to the student after they answer.
LESSON TEXT:
"""
${text}
"""
Write ${n} multiple-choice question${n === 1 ? '' : 's'} about this idea: "${concept}". Stay on this idea. Follow every rule in the brief.
${asked ? 'THE TEACHER ASKED FOR THIS. Do it first: it comes before the style order below (but never break the source rule, the two styles or the limits): ' + asked + '\n' : ''}Styles, in this order: ${stylePlan(n, existing.length).map((x, i) => (i + 1) + '=' + (x === 'A' ? 'STYLE A (direct)' : 'STYLE C (exam: choose the type that fits the idea and the lesson)')).join(', ')}. Never write a story question.
Fields:
- "text": the question, a full sentence, at most ${L.question} characters, ends with a question mark or is a clear fill-in sentence with one blank written as _____.
- "options": exactly 4 different strings, each at most ${L.option} characters, no letters or numbers in front.
- "answer": the position of the right option: 0, 1, 2 or 3. Vary it between questions.
- "quote": a piece of the lesson text copied exactly, at most ${L.quote} characters.
- "why": one or two simple sentences saying why the right answer is right, as a plain statement of the fact, at most ${L.why} characters. Speak straight to the student. NEVER write "the lesson", "the text", "the notes", "the passage", "the file" or "according to". Wrong: "The lesson states that plants make food by photosynthesis." Right: "Plants make their own food by photosynthesis." Do not mention letters or positions.
${existing.length ? 'Do NOT repeat or rephrase these existing questions:\n' + existing.slice(-40).map(t => '  * ' + t).join('\n') + '\n' : ''}If the lesson does not give enough material for ${n} good questions on this idea, return fewer. Never invent.
Return: {"questions": [{"concept": "${concept}", "text": "...", "options": ["..","..","..",".."], "answer": 0, "quote": "...", "why": "..."}]}`;

export const twins = (text, qs) => `TASK:twins
USED FOR: every question has a hidden twin that a student sees in a different practice round. A student has only mastered a fact when they answer the question AND its twin right, so the twin must test the SAME fact, but a student who memorised the first question must not be able to answer the twin from memory.
LESSON TEXT:
"""
${text}
"""
For each question below write ONE twin. Follow every rule in the brief.
- Same fact and same "quote" as the original (copy the original quote, or another exact piece of the lesson about the same fact).
- Different wording of the question. Different right option wording, and at least 2 different wrong options. Never the same four options in a different order.
- Same style as the original: a direct question stays STYLE A, an exam question stays STYLE C (you may use a different Style C type). Same difficulty. Never write a story question.
- Same fields and limits as before: "text" at most ${L.question} characters, 4 different options each at most ${L.option} characters, "answer" 0 to 3 (vary it), "why" at most ${L.why} characters.
Originals (i = number):
${JSON.stringify(qs.map((q, i) => ({ i, concept: q.concept, text: q.text, options: q.options, right: q.options[q.answer], quote: q.quote })))}
Return: {"twins": [{"i": 0, "concept": "...", "text": "...", "options": ["..","..","..",".."], "answer": 0, "quote": "...", "why": "..."}]}`;

export const hints = qs => `TASK:hints
USED FOR: when a student picks a WRONG option, the phone shows the hint written for that option, under the question's "why". The student then tries again, so the hint must help them think, not give the answer away.
For every question below write a hint for each WRONG option (use null for the right option).
Rules: at most ${L.hint} characters and at most 25 words. Say why THIS wrong choice does not fit, pointing the student toward the idea in plain words. Speak straight to the student and NEVER mention "the lesson", "the text", "the notes" or "the file". Never say which option is right, never repeat the right option's words, never say "the correct answer is". Do not blame the student. Use only what the quote says.
Questions (i = number, right = position of the right option):
${JSON.stringify(qs.map((q, i) => ({ i, text: q.text, options: q.options, right: q.answer, quote: q.quote })))}
Return: {"hints": [{"i": 0, "hints": [null, "...", "...", "..."]}]}  (each "hints" array has exactly 4 entries, null at the right option)`;

export const chat = (text, qs, message, titleNow, status, past) => `TASK:chat
USED FOR: the teacher is chatting with you on the lesson page. Your "reply" is shown in the chat. Your "actions" are carried out by the server, which checks each one. The chat is the only place the teacher can ask you for changes.
LESSON TEXT:
"""
${text}
"""
The lesson is ${status === 'published' ? 'LIVE for students (changes affect students now)' : 'still being reviewed by the teacher'}.
Current title: "${titleNow}"
Current questions:
${qs.map((q, i) => `${i + 1}. [${q.concept || ''}] ${q.text}`).join('\n') || '(none)'}

${past && past.length ? 'Earlier in this chat (oldest first):\n' + past.map(m => (m.who === 'teacher' ? 'Teacher: ' : 'Tibeb: ') + m.text.slice(0, 220)).join('\n') + '\nUse it to understand words like "it", "that one", "again", "the same".\n\n' : ''}The teacher writes: "${message}"

You are Tibeb. Never call yourself an AI or a bot. Reply in one or two plain sentences, in the teacher's language level (simple English). When the teacher asks to change a question, use rewrite_question and put exactly what they want in "instruction" (their words, with the new topic or form). The server writes it, checks it against what they asked and against the lesson, then puts it on the card. Allowed actions (this is the complete list):
  {"type": "remove_question", "n": 3}
  {"type": "add_questions", "count": 2, "about": "optional idea from the lesson"}
  {"type": "rewrite_question", "n": 2, "instruction": "what to change"}
  {"type": "set_title", "title": "..."}
Rules: at most 5 actions. You cannot publish, unpublish, delete the lesson, change the test, edit a student's progress, or see students. If asked, say you cannot and tell the teacher the button on the page that does it. If the teacher only chats or asks something that is not about this lesson, answer briefly and use no actions. Never say you did something that is not in "actions". Question numbers are the numbers shown above. New or rewritten questions follow all the brief's rules and only use the lesson text.
Return: {"reply": "...", "actions": []}`;

export const rewrite = (text, q, instruction) => `TASK:rewrite
USED FOR: replaces one question the teacher wants changed. The old question is removed and this one takes its place; it goes back to "needs review".
LESSON TEXT:
"""
${text}
"""
Change this question as the teacher asked: ${instruction}
Current question: ${JSON.stringify({ text: q.text, options: q.options, answer: q.answer, quote: q.quote, why: q.why })}
Keep it about the same idea unless the teacher says otherwise, and keep it in STYLE A (direct) or STYLE C (exam) as the brief says; never a story question. Follow every rule in the brief and the same fields as before (text, 4 options, answer, quote copied exactly, why).
Return: {"question": {"concept": "${q.concept || ''}", "text": "...", "options": ["..","..","..",".."], "answer": 0, "quote": "...", "why": "..."}}`;

export const analyze = facts => `TASK:analyze
GOAL: tell the teacher, like a thoughtful colleague in the staff room, where students are going wrong in their lessons. You read the counted results of the students' answers and describe the pattern in plain words.
FACTS (counted from real student answers, first try only; the teacher already sees every number on the page):
${JSON.stringify(facts)}
How to read them: more wrong answers and more different students missing something means a bigger problem. "commonWrongAnswer" next to "rightAnswer" shows what students mix up. A concept with few answers is not worth mentioning.
Write like a person talking, in warm plain English a busy teacher reads in seconds.
HARD RULES:
- NEVER write a number, a percent, a count or words like "many of the 5" or "3 students". Use words: "most students", "a few", "some", "nearly everyone".
- Name the concepts and say what students confuse, for example "they treat biomimicry as simple imitation". Use the commonWrongAnswer and rightAnswer to say it clearly, but describe the idea; do not list options.
- Never name a student. Say "concept", never "topic".
- If nothing is really wrong, say the class is doing well and stop.
Return JSON:
{"overall": "ONE sentence, at most 140 characters: how the class is doing and the one idea that needs attention.",
 "summary": "At most 420 characters, 3 to 4 sentences: the main pattern first, then smaller ones, then ONE last sentence with a gentle suggestion for the teacher (for example 'A quick recap of X would clear up the biggest one.'). Only suggest something that follows from the wrong answers.",
 "lessons": [{"lesson": "title copied exactly from the facts", "overall": "ONE sentence about this lesson", "note": "At most 380 characters: which concepts in this lesson are missed and what students confuse, then one last gentle suggestion sentence."}]}`;

// the second look at new questions. The marked answer is deliberately not sent.
export const verify = (text, list) => `TASK:verify
USED FOR: checking new practice questions before students see them.
LESSON TEXT:
"""
${text}
"""
Answer each question yourself using ONLY the lesson text above. Positions start at 0. Give -1 if the text does not settle it, or if more than one option is right, or if none is right.
Questions:
${JSON.stringify(list.map((q, i) => ({ i, text: q.text, options: q.options })))}
Return: {"answers": [{"i": 0, "answer": 2}]}`;

// Insights does not need the lesson brief. It needs the platform, the privacy rule and the output rule.
export const insightSystem = `You are the analyst inside Tibeb KSS, a school practice website where students in Ethiopia (Grade 9 to 12) practise multiple-choice questions made from their teacher's lessons. Your job is to study the students' wrong answers and tell the teacher, in a friendly human voice, where students struggle. You work only from the counted facts you are given, never see student names and never invent any. Use simple English that a busy teacher reads in seconds. Reply with ONE JSON object and nothing else.`;


// ---- extras: for every question the teacher reviews, one more question that goes deeper into the same idea (hidden from the teacher, used in Set 1)
export const extras = (text, qs) => `TASK:extras
USED FOR: students practise Set 1 until they have answered every question in it right. Besides the questions the teacher reviewed, each one gets an EXTRA question about the same idea, so a student who learns by heart one question must still understand the idea to answer the extra one. The teacher does not read extras, so they must be safe and clear.
LESSON TEXT:
"""
${text}
"""
For each question below write ONE extra. Follow every rule in the brief.
- The same idea or topic as the original, but a different angle: ask about another part, term, cause, result, group or sequence of it. Write it in STYLE A (direct) or STYLE C (exam), the other one from the original if the lesson allows. Never write a story question.
- A different fact sentence from the lesson when the lesson has one (give its exact "quote"); otherwise another exact piece about the same idea.
- Never the same question, never the same four options, never the same right answer wording.
- Same fields and limits: "text" at most ${L.question} characters, 4 different options each at most ${L.option} characters, "answer" 0 to 3 (vary it), "why" at most ${L.why} characters.
Originals (i = number):
${JSON.stringify(qs.map((q, i) => ({ i, concept: q.concept, text: q.text, options: q.options, right: q.options[q.answer], quote: q.quote })))}
Return: {"extras": [{"i": 0, "concept": "...", "text": "...", "options": ["..","..","..",".."], "answer": 0, "quote": "...", "why": "..."}]}`;

// ---- study note: written for the students, one idea at a time, then a short overview
const STYLE = {
  quant: 'This is a subject of rules and calculations. For each rule: state it, say what every symbol means, give the units where there are any, then show one or two WORKED EXAMPLES, step by step, with every line of working and the final answer. Use only rules that the lesson states. Check every calculation twice before you write it.',
  language: 'This is a language subject. For each rule or idea: say it simply, show it with several short example sentences taken from or modelled on the lesson, show common mistakes next to the correct form, and add a short memory tip. Keep any words in other languages exactly as the lesson writes them.',
  science: 'This is a science subject. Explain WHAT it is, HOW it works step by step, and WHY it matters. Define each technical word the first time you use it. Use a process list for anything that happens in stages and a small table to compare things.',
  humanities: 'This is a subject about people, places, events or ideas. Explain what happened or what the idea is, why it happened, and what came from it. Use a timeline list for events in order, and a small table to compare. Keep names, dates and places exactly as the lesson gives them.',
  practical: 'This is a practical subject. Explain each idea in plain words, show the steps of how to do it, and add safety or good-practice tips that the lesson mentions.'
};
const KIND = { math: 'quant', physics: 'quant', chemistry: 'quant', economics: 'quant', ict: 'practical', english: 'language', amharic: 'language', afaan: 'language', biology: 'science', geography: 'humanities', history: 'humanities', civics: 'humanities', hpe: 'practical', cte: 'practical', agriculture: 'science' };
export const noteStyle = subjectKey => STYLE[KIND[subjectKey] || 'science'];
const BLOCKS = `The "blocks" of a section are written in this order of use and each block is one of:
  {"t":"p","text":"a short paragraph of 1 to 4 sentences"}
  {"t":"list","items":["..",".."]}                              (bullets, 2 to 7 items)
  {"t":"steps","items":["..",".."]}                             (numbered steps of a process or a method)
  {"t":"terms","items":[{"term":"..","meaning":".."}]}          (words to learn, 1 to 6)
  {"t":"formula","text":"plain characters, for example: speed = distance / time","note":"what every symbol means"}
  {"t":"example","title":"short title","problem":"..","steps":["..",".."],"answer":".."}   (a worked example; problem/steps/answer all required)
  {"t":"table","head":["..",".."],"rows":[["..",".."]]}         (2 to 4 columns, at most 8 rows)
  {"t":"tip","text":"a memory tip or a common mistake to avoid"}`;
export const noteSection = (text, concept, subjectKey, n, total) => `TASK:note_section
USED FOR: this is ONE section of the study note a student reads BEFORE practising. The student has not seen the teacher's file. After reading, they must be able to answer questions about this idea. Write it as a good teacher explains it to the class.
LESSON TEXT:
"""
${text}
"""
Write section ${n} of ${total}: "${concept.name}"${concept.summary ? ' (' + concept.summary + ')' : ''}.
- Explain it fully and clearly in simple English for the grade: what it is, how it works, why it matters. Use ONLY facts, rules, numbers and names that are in the lesson text. You may explain them in simpler words and give examples that apply the lesson's own rules, but never add a new fact, date, name or number as if the lesson said it.
- ${STYLE[KIND[subjectKey] || 'science']}
- Plain text only: no markdown, no HTML, no emoji. Write maths in plain characters (x^2, sqrt(16), 3/4, 5 x 6).
- 4 to 9 blocks, about 150 to 350 words in all. Start with a "p" block that says in one or two sentences what this section is about.
${BLOCKS}
Return: {"heading":"${concept.name.replace(/"/g, '')}","blocks":[...]}`;
export const noteOverview = (sections, title) => `TASK:note_overview
USED FOR: the opening and closing parts of a study note. The sections of the note are already written; you only see their headings and first lines.
LESSON TITLE: ${title}
SECTIONS:
${sections.map((s, i) => (i + 1) + '. ' + s.heading + ' - ' + (s.blocks.find(b => b.t === 'p') || { text: '' }).text.slice(0, 160)).join('\n')}
Write:
- "intro": 2 to 3 simple sentences telling a student what this lesson is about and what they will be able to do after studying it.
- "keyPoints": 5 to 9 short sentences, the most important things to remember, each taken from the sections above.
- "glossary": up to 10 {"term","meaning"} of the main technical words in the sections above (an empty list if there are none).
Plain text only. Do not add facts that are not in the sections above.
Return: {"intro":"..","keyPoints":["..",".."],"glossary":[{"term":"..","meaning":".."}]}`;

// the first thing Tibeb says in the chat when the questions are ready: its own short summary for the teacher
export const hello = (title, concepts, n, asked, photos) => `TASK:hello
USED FOR: your first chat message to the teacher, shown on the review page. Plain, warm, first person ("I").
Lesson title: "${title}"
Main ideas you found: ${concepts.length ? concepts.join('; ') : '(not listed)'}
Questions you wrote: ${n}${n < asked ? ' (the teacher asked for ' + asked + ', but the ' + (photos ? 'photos' : 'file') + ' only had enough for ' + n + ')' : ''}
The server already starts the message with "Hi <name>!". Write ONE or TWO warm, friendly sentences, under 35 words, like a helpful colleague: say what the lesson is about in your own words, that you enjoyed or finished writing the questions, and that you hope they feel right. Do not start with Hi or Hello. Do not list the ideas, do not give counts, do not say how to use the chat (the server adds those). No emoji. Do not say "AI".
Reply as JSON: {"reply": "..."}`;
// before a rewritten question goes onto the card, a second look: does it do what the teacher asked?
export const judge = (text, q, instruction) => `TASK:judge
USED FOR: checking one rewritten question before the teacher sees it.
LESSON TEXT:
"""
${text}
"""
The teacher asked: "${instruction}"
New question: ${JSON.stringify({ text: q.text, options: q.options, answer: q.answer, quote: q.quote, why: q.why })}
Check all of these: (1) it does what the teacher asked, (2) the option at "answer" (0 is the first option) is the only right answer according to the lesson text, (3) the quote is a real sentence from the lesson text and supports that answer, (4) it is a direct question or an exam-style question, not a story.
Reply as JSON: {"ok": true or false, "problem": "one short sentence saying what is wrong, or empty"}`;
