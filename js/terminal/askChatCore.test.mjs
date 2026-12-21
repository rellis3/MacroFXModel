// node js/terminal/askChatCore.test.mjs: the Ask panel's thread (kept as long as the server remembers it), its follow-ups and its wording.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { THREAD_KEY, KEEP, HOURS, cleanTurn, loadThread, saveThread, addQuestion, settle, setVote, metaLine, followUps, answerHtml, waitText, turnTime, STARTERS } from './askChatCore.js';
import { MEMORY_KEEP, MEMORY_HOURS } from '../deskAskAgent.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const NOW = Date.parse('2026-12-21T09:00:00Z');

ok(KEEP === MEMORY_KEEP && HOURS === MEMORY_HOURS, 'the thread on screen is as long and as old as what the server remembers');

// a question, then its answer
let t = addQuestion([], { id: 'a', at: NOW, q: '  why is gold up?  '.trim(), spoken: true, who: 'rates', deep: false });
ok(t.length === 1 && t[0].state === 'wait' && t[0].spoken && t[0].answer === '', 'a question is a waiting turn');
const reply = { ok: true, answer: 'Bottom line: real yields fell.\n\nWhy: the 10y moved.', who: 'rates', name: 'Rates', sources: ['core yield-2y'], steps: ['core yield-2y', 'prices XAU_USD'], check: { still: ['4.21%'] }, at: 'srv-1', model: 'deepseek-chat', remembered: 2, timing: { totalMs: 5300 } };
t = settle(t, 'a', reply);
ok(t[0].state === 'done' && t[0].name === 'Rates' && t[0].serverAt === 'srv-1' && t[0].still[0] === '4.21%' && t[0].steps.length === 2, 'the reply lands on its turn');
ok(metaLine(reply) === 'Rates · remembers 2 earlier · deepseek-chat · 5 s' && metaLine({ ok: false }) === '' && metaLine({ ok: true, who: 'helix', name: 'Helix', fast: true }) === 'quick catch-up', 'the line under an answer');
ok(settle(addQuestion([], { id: 'b', at: NOW, q: 'x' }), 'b', { ok: false, error: 'busy' })[0].state === 'error' && settle(addQuestion([], { id: 'b', at: NOW, q: 'x' }), 'b', null)[0].error === 'No answer came back.', 'a failure is shown, never dropped');
ok(settle(t, 'zzz', reply) !== t && settle(t, 'zzz', { ok: false })[0].state === 'done', 'a reply for another turn changes nothing');
ok(setVote(t, 'a', 'up')[0].vote === 'up', 'the thumb is kept');

// the store
const st = mem();
ok(saveThread(st, t) && loadThread(st, NOW + 3600e3).length === 1 && loadThread(st, NOW + 3600e3)[0].answer === t[0].answer, 'saved and read back');
ok(loadThread(st, NOW + (HOURS + 1) * 3600e3).length === 0, 'a turn older than the server memory is not shown');
ok(loadThread({ getItem() { throw new Error('blocked'); } }, NOW).length === 0 && saveThread({ setItem() { throw new Error('full'); } }, t) === false && loadThread(null, NOW).length === 0, 'a blocked store never throws');
st.setItem(THREAD_KEY, '{"not":"a list"}'); ok(loadThread(st, NOW).length === 0, 'a broken store gives an empty thread');
st.setItem(THREAD_KEY, JSON.stringify([null, 5, { at: 'x', q: 'bad' }, { at: NOW, q: '' }, { at: NOW, q: 'left waiting', state: 'wait' }]));
const lost = loadThread(st, NOW);
ok(lost.length === 1 && lost[0].state === 'lost' && /reloaded/.test(lost[0].error), 'junk is dropped; a turn cut off by a reload says so');
ok(cleanTurn({ at: NOW, q: 'q', state: 'done', vote: 'sideways', sources: 'no' }).vote === null && cleanTurn({ at: NOW, q: 'q', state: 'done', sources: 'no' }).sources.length === 0, 'fields are cleaned');
let many = []; for (let i = 0; i < KEEP + 5; i++) many = addQuestion(many, { id: `k${i}`, at: NOW + i, q: `q${i}` });
ok(many.length === KEEP && many[0].q === 'q5', 'at most KEEP turns, the oldest go first');

// follow-ups
ok(followUps([]).length === 0 && followUps(addQuestion([], { id: 'w', at: NOW, q: 'x' })).length === 0, 'no follow-ups while there is nothing to follow');
const short = settle(addQuestion([], { id: 's', at: NOW, q: 'x' }), 's', { ok: true, answer: 'Short answer.' });
const fu = followUps(short);
ok(fu.length === 4 && !fu.includes('Say that more simply.') && fu.includes('What would change the picture?'), 'four follow-ups that fit a short answer');
const longA = settle(addQuestion([], { id: 'l', at: NOW, q: 'x' }), 'l', { ok: true, answer: `${'word '.repeat(150)}\nWhat would change the picture: a break.\nHow sure: fairly.` });
const fl = followUps(longA);
ok(fl[0] === 'Say that more simply.' && !fl.includes('What would change the picture?') && !fl.some(x => /how sure/i.test(x)), 'a long answer offers the simpler version and skips what it already covered');
const asked = settle(addQuestion(short, { id: 's2', at: NOW + 1, q: 'what would change the picture?' }), 's2', { ok: true, answer: 'Short again.' });
ok(!followUps(asked).includes('What would change the picture?'), 'a follow-up already asked is not offered again');
ok(STARTERS.length === 4 && [...STARTERS, ...fu, ...fl].every(s => !/\b(buy|sell|long|short|should i trade)\b/i.test(s)), 'starters and follow-ups ask for description, never a trade');

// wording
const h = answerHtml('Bottom line: <b>up</b> & away.\nstill line one.\n\nWhy: because.', esc);
ok(h === '<p><b>Bottom line:</b> &lt;b&gt;up&lt;/b&gt; &amp; away.<br>still line one.</p><p><b>Why:</b> because.</p>', 'an answer is escaped, labelled and split into paragraphs');
ok(answerHtml('', esc) === '<p></p>' && answerHtml(null, esc) === '<p></p>', 'an empty answer is still safe');
ok(waitText(0, false) === 'Looking things up' && /minute/.test(waitText(55, false)) && /deep/.test(waitText(90, true)), 'the waiting line follows the clock');
ok(turnTime(NOW, NOW + 60e3) === '09:00' && /^[A-Z][a-z]{2} 09:00$/.test(turnTime(NOW, NOW + 30 * 3600e3)), 'the time of a turn, with the day once it is not today (London)');

// the page: one Ask, and it is the panel
const html = fs.readFileSync(path.join(ROOT, 'desk-terminal.html'), 'utf8'), view = fs.readFileSync(path.join(ROOT, 'js/terminal/askChat.js'), 'utf8');
ok(/href="js\/terminal\/ask-chat\.css"/.test(html) && /src="js\/terminal\/askChat\.js"/.test(html), 'the page loads the panel and its styles');
ok(!/id="qgo"|id="qnew"|openModal\(`<div class="ch"><span class="lbl">Ask the desk/.test(html), 'the old pop-up is gone, so there is one way to ask');
ok(/'\/api\/desk-ask'/.test(view) && /'\/api\/desk-ask\/forget'/.test(view) && /'\/api\/desk-ask\/feedback'/.test(view), 'the same three routes as before');
ok(/if \(!r\?\.ok\) return flash\(/.test(view), 'New chat keeps the thread when the server could not forget it');
console.log(`askChatCore: ${n} checks OK`);
