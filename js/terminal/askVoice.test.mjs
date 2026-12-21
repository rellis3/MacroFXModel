// node js/terminal/askVoice.test.mjs: Helix's voice in the terminal's Ask the desk box: what is read aloud, the switch, and the page wiring.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { speechOf, voiceOn, setVoiceOn, VOICE_KEY, spaceIsOurs } from './askVoice.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

ok(speechOf({ speech: 'a', spoken: 'b', answer: 'c' }) === 'a' && speechOf({ spoken: 'b', answer: 'c' }) === 'b' && speechOf({ answer: 'c' }) === 'c' && speechOf(null) === '', 'speech text first, then spoken, then the answer');
const long = speechOf({ answer: 'word '.repeat(1000) });
ok(long.length < 2500 && /The rest is on screen\.$/.test(long), 'a long answer is cut at a word and says the rest is on screen');
const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
ok(voiceOn(st) === false, 'the voice starts off (a typed question is not read aloud unless switched on)');
m.set(VOICE_KEY, '1'); ok(voiceOn(st) === true, 'remembered on');
ok(voiceOn({ getItem() { throw new Error('x'); } }) === false, 'a blocked store never throws');
setVoiceOn(false, { localStorage: st }); ok(voiceOn(st) === false, 'switched off'); setVoiceOn(true, { localStorage: st }); ok(voiceOn(st) === true, 'and on again');

const html = fs.readFileSync(path.join(ROOT, 'desk-terminal.html'), 'utf8'), src = fs.readFileSync(path.join(ROOT, 'js/terminal/askVoice.js'), 'utf8');
const chat = fs.readFileSync(path.join(ROOT, 'js/terminal/askChat.js'), 'utf8');
ok(/<script type="module" src="js\/terminal\/askChat\.js">/.test(html) && /from '\.\/askVoice\.js'/.test(chat) && !/<script[^>]*askVoice/.test(html), 'the Ask panel loads the voice; the page has no second copy');
ok(/mode: voiceOn\(store\) \? 'voice' : null/.test(chat) && /speak\(r, win\)/.test(chat) && /function close\(\) \{[^}]*stopVoice\(win\)/.test(chat), 'asks in voice mode when on, reads the answer, stops when the panel closes');
ok(/from '\.\/pushToTalk\.js'/.test(src) && /from '\.\/jarvisVoiceClient\.js'/.test(src), 'the same hold-to-talk and voice as Helix');
// Space: ours anywhere except while typing, inside the Ask box, or when another part of the page already used the key
const el = sel => ({ closest: q => (q.split(',').some(x => x.trim() === sel) ? {} : null) });
const docShut = { getElementById: () => ({ hidden: true }) }, docOpen = { getElementById: () => ({ hidden: false }) };
const ev = (o = {}) => ({ key: ' ', ctrlKey: false, metaKey: false, altKey: false, defaultPrevented: false, target: el('body'), ...o });
ok(spaceIsOurs(ev(), docShut) && spaceIsOurs(ev({ target: el('button') }), docShut), 'Space anywhere on the page, a focused button included');
ok(!spaceIsOurs(ev({ target: el('input') }), docShut) && !spaceIsOurs(ev({ target: el('textarea') }), docShut) && !spaceIsOurs(ev({ target: el('select') }), docShut), 'not while typing');
ok(!spaceIsOurs(ev({ defaultPrevented: true }), docShut), 'not when another handler used it (Replay play, the time dock)');
ok(!spaceIsOurs(ev(), docOpen) && !spaceIsOurs(ev({ key: 'a' }), docShut) && !spaceIsOurs(ev({ ctrlKey: true }), docShut), 'not with the Ask box open, other keys or with Ctrl');
ok(/id="micbtn"[^>]*data-surface="widget\.ask"/.test(html) && /mountTalkAnywhere\(/.test(chat) && /setAttribute\('data-surface', 'widget\.ask'\)/.test(chat), 'the floating mic and the panel are owner-only like Ask the desk, and wired');
ok(/onPress\?\.\(\); talk\.press\(\)/.test(src) && /onPress: \(\) => open\(\{ focus: false \}\)/.test(chat), 'holding to talk opens the panel, so the listening shows in the thread');
console.log(`askVoice: ${n} checks OK`);
