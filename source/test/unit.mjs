// (c) 2026 Joey Anley. All rights reserved. Review copy for the AIGEN Hackathon judges only, not for reuse. See LICENSE and JUDGING-NOTICE.md in the repository root.
// Checks of the rules that guard what the AI writes. No server needed:  node test/unit.mjs
import { cleanQuestion } from '../src/worker/ai/pipeline.js';
import { keysOf, aiStatus } from '../src/worker/ai/providers.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const good = { concept: 'Mitosis', text: 'What does mitosis make from one cell?', options: ['Two identical cells', 'Four different cells', 'One bigger cell', 'Two half cells'], answer: 0, quote: 'Mitosis is the kind of cell division that makes two identical cells from one cell.', why: 'The lesson says mitosis makes two identical cells.' };
ok(cleanQuestion(good)?.answer === 0, 'a good question passes');
ok(cleanQuestion({ ...good, options: ['A) Two identical cells', 'B. Four different cells', '3) One bigger cell', '(d) Two half cells'] })?.options[0] === 'Two identical cells', 'letters in front of options are removed');
ok(cleanQuestion({ ...good, text: '**What** does mitosis make?' })?.text === 'What does mitosis make?', 'markdown is removed');
ok(!cleanQuestion({ ...good, options: ['Two identical cells', 'Four different cells', 'One bigger cell', 'All of the above'] }), '"all of the above" is rejected');
ok(!cleanQuestion({ ...good, options: ['Two identical cells', 'Two identical cells', 'One bigger cell', 'Two half cells'] }), 'repeated options are rejected');
ok(!!cleanQuestion({ ...good, text: 'All of the following are made by mitosis EXCEPT:' }), 'an exam-style EXCEPT question is accepted');
ok(!cleanQuestion({ ...good, text: 'Which of these is not a thing mitosis does not make?' }), 'a double negative is rejected');
ok(!cleanQuestion({ ...good, text: 'A student looks at a cell under a microscope. What is mitosis making?' }), 'a made-up story question is rejected');
ok(!cleanQuestion({ ...good, text: 'Imagine a cell is dividing. What does mitosis make?' }), '"imagine" story questions are rejected');
ok(!!cleanQuestion({ ...good, text: 'Which shows the correct order of the stages of mitosis?', options: ['Prophase → Metaphase → Anaphase → Telophase', 'Metaphase → Prophase → Anaphase → Telophase', 'Prophase → Anaphase → Metaphase → Telophase', 'Telophase → Anaphase → Metaphase → Prophase'] }), 'an order question with arrows is accepted');
ok(!cleanQuestion({ ...good, text: 'Looking at option B, what is right?' }), 'mentions of option letters are rejected');
ok(!cleanQuestion({ ...good, text: 'x'.repeat(300) }), 'a question over the length limit is rejected');
ok(!cleanQuestion({ ...good, options: ['a', 'b', 'c'] }), 'three options are rejected');
ok(!cleanQuestion({ ...good, answer: 4 }), 'an answer position outside 0-3 is rejected');
const env = { GROQ_API_KEY: 'a', GROQ_API_KEY_2: 'b', GROQ_API_KEY_X: 'no', GEMINI_API_KEY: '  ' };
ok(keysOf(env, 'GROQ_API_KEY').join() === 'a,b', 'two Groq keys are found, a stray name is not');
ok(keysOf(env, 'GEMINI_API_KEY').length === 0, 'a blank key counts as missing');
ok(aiStatus({}).ready === false && aiStatus({ AI: {} }).ready === true && aiStatus({ AI: {} }).main === false, 'AI status: none / only Cloudflare');
console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
{ const { direct } = await import('../src/worker/lib/util.js');
  const t = (a, b, m) => { if (direct(a) !== b) { console.log('FAIL', m, JSON.stringify(direct(a))); process.exitCode = 1; } };
  t('The lesson states that animals without a backbone are invertebrates, so that is the correct term.', 'Animals without a backbone are invertebrates, so that is the correct term.', 'lesson states');
  t('According to the notes, plants make food.', 'Plants make food.', 'according to');
  t('Think about what the nucleus controls.', 'Think about what the nucleus controls.', 'plain stays'); }
