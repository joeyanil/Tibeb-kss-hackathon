'use strict';
var SCHOOL = { name:'Kilinto Secondary School', short:'KSS' };
var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
var SECS = LETTERS.slice();   /* the real list comes from the school settings (Main Admin) */
var GRADES = { 9:SECS, 10:SECS, 11:SECS, 12:SECS };
var SUBJECTS = {
  biology:{ name:'Biology', cls:'t-bio' }, physics:{ name:'Physics', cls:'t-phy' }, chemistry:{ name:'Chemistry', cls:'t-che' },
  math:{ name:'Mathematics', cls:'t-mat' }, ict:{ name:'ICT', cls:'t-ict' },
  english:{ name:'English', cls:'t-phy' }, amharic:{ name:'Amharic', cls:'t-ict' }, afaan:{ name:'Afaan Oromo', cls:'t-bio' },
  geography:{ name:'Geography', cls:'t-bio' }, history:{ name:'History', cls:'t-che' }, civics:{ name:'Citizenship Education', cls:'t-mat' },
  economics:{ name:'Economics', cls:'t-ict' }, hpe:{ name:'Sport (HPE)', cls:'t-phy' }, cte:{ name:'CTE', cls:'t-che' }, agriculture:{ name:'Agriculture', cls:'t-bio' }
};
/* The school's real subject lists (from the KSS architecture files, seed data). They are settings, not code. */
var GRADE_SUBJECTS = { 9:['amharic','english','afaan','math','physics','chemistry','biology','geography','history','civics','economics','ict','hpe'] };
GRADE_SUBJECTS[10] = GRADE_SUBJECTS[9];
var STREAMS = { natural:{ name:'Natural Science', hint:'Physics, Chemistry, Biology', subjects:['english','math','ict','cte','physics','chemistry','agriculture','biology'] },
                social:{ name:'Social Science', hint:'Geography, History, Economics', subjects:['english','math','ict','cte','geography','history','economics'] } };
function subjectsFor(grade, stream){ return +grade >= 11 ? (STREAMS[stream] ? STREAMS[stream].subjects : null) : GRADE_SUBJECTS[9]; }
