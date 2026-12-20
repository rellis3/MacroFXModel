import assert from 'node:assert/strict';
import { cleanHeard, cleanJudged, storyScript, podcastScript, listenerLine, listenerPrompt, judgePrompt, listenerSystem, LISTENER_SYSTEM, LISTENER_DESK_SYSTEM } from './helixListenerCore.js';

// the listener's reply: a takeaway is required; feeling must be one of four; lost capped at five and empty quotes dropped
assert.equal(cleanHeard({ feeling: 'calm' }), null);
const h = cleanHeard({ takeaway: 'The Fed is running out of cash.', feeling: 'ALARMED', feeling_why: 'nearly empty', lost: [{ quote: 'IORB', why: '?' }, { quote: '' }, 1, 2, 3, 4, 5], would_think: 'sell' });
assert.equal(h.feeling, 'alarmed'); assert.equal(h.lost.length, 1); assert.equal(h.lost[0].quote, 'IORB');
assert.equal(cleanHeard({ takeaway: 'x', feeling: 'grumpy' }).feeling, null);

// the judge: verdict must be one of three
assert.equal(cleanJudged({ verdict: 'maybe' }), null);
assert.deepEqual(cleanJudged({ verdict: 'Mismatch', misled: 'serious', gap: 'g', fix: 'f' }), { verdict: 'mismatch', misled: 'serious', gap: 'g', fix: 'f' });

// the story as heard, and what it meant; the listener's prompt never carries what was meant
const story = { thesis: { headline: 'Cash is tight but flowing', say: 'Reserves are flat and the Fed is adding.' }, stories: [{ title: 'Repo', say: 'SOFR sat at the floor on a tax date.' }], against: 'SOFR above the floor on ordinary days', question: 'Does it last?' };
const sc = storyScript(story);
assert.match(sc.text, /Cash is tight but flowing\./); assert.match(sc.text, /Repo\. SOFR/); assert.match(sc.text, /What would show this wrong/);
assert.match(sc.intended, /It would be shown wrong if/);
const lp = listenerPrompt({ what: 'the morning story', text: sc.text });
assert.ok(!lp.includes('It would be shown wrong if'), 'the listener never sees what was meant');
assert.match(judgePrompt({ what: 'x', intended: sc.intended, heard: h }), /WHAT IT MEANT[\s\S]*WHAT THE LISTENER TOOK AWAY/);

// a podcast: speaker lines, chapters and the week's stories in what it meant
const pod = podcastScript({ episodeTitle: 'Repo week', segments: [{ speaker: 'HOST', text: 'Hello', chapter: 'intro' }, { speaker: 'ANALYST', text: 'Repo', chapter: 'priced' }] }, { kind: 'weekly', stories: [{ date: '2026-12-18', story }] });
assert.equal(pod.text, 'HOST: Hello\nANALYST: Repo');
assert.match(pod.intended, /Episode: Repo week\./); assert.match(pod.intended, /It covers: intro, priced\./); assert.match(pod.intended, /2026-12-18: Cash is tight/);

// the log line
assert.equal(listenerLine({ heard: h, judged: { verdict: 'mismatch', misled: 'serious', gap: 'heard a crisis' } }), 'mismatch (seriously misled), listener alarmed: heard a crisis');
assert.equal(listenerLine({ error: 'no key' }), 'listener failed: no key');
// two audiences (owner 2026-12-19): the morning story is heard by someone who knows the trade, the podcasts by a learner
assert.equal(listenerSystem('desk'), LISTENER_DESK_SYSTEM); assert.equal(listenerSystem('learner'), LISTENER_SYSTEM); assert.equal(listenerSystem(undefined), LISTENER_SYSTEM);
assert.match(LISTENER_DESK_SYSTEM, /do not need it explained/); assert.match(LISTENER_SYSTEM, /learning about markets/);
assert.match(judgePrompt({ what: 'x', intended: 'y', heard: h, audience: 'desk' }), /Audience: an informed market professional/);
assert.match(judgePrompt({ what: 'x', intended: 'y', heard: h }), /Audience: a learner/);
console.log('helixListenerCore: ok');
