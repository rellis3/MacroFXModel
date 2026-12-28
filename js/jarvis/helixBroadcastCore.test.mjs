// node js/jarvis/helixBroadcastCore.test.mjs
import assert from 'node:assert/strict';
import { validatePublished, validateFailed, publishedText, failedText, readStore, addItem, addFailure, specialsDue, releaseKey, validateEpisode, podcastRss, audioVer, durWords, DAY_CAP, FAIL_CAP, KV_KEY } from './helixBroadcastCore.js';
import { mount, pushOk, feedKey } from './helixBroadcast.js';

const T = Date.parse('2026-11-27T07:31:00Z');

// ── validation: the link is built from the id, never taken from the body ──
let v = validatePublished({ videoId: 'abcDEF12345', title: 'H.E.L.I.X. Morning Briefing · Fri 27 Nov 2026', part: 'morning', seconds: 271.4, url: 'https://evil.example/x' }, T);
assert.ok(v.ok); assert.equal(v.item.url, 'https://youtu.be/abcDEF12345'); assert.equal(v.item.seconds, 271.4); assert.equal(v.item.format, 'wide');
assert.equal(validatePublished({ videoId: 'abcDEF12345', title: 't', part: 'short' }).item.url, 'https://youtube.com/shorts/abcDEF12345', 'a Short gets the shorts link');
for (const bad of [{}, { videoId: 'abc', title: 't', part: 'morning' }, { videoId: 'abcDEF12345', title: '', part: 'morning' }, { videoId: 'abcDEF12345', title: 't', part: 'lunch' }, { videoId: 'abcDEF12345', title: 't', part: 'podcast' }, { videoId: 'abc"<b>1234', title: 't', part: 'morning' }])
  assert.ok(!validatePublished(bad).ok, JSON.stringify(bad));
assert.equal(validatePublished({ videoId: 'abcDEF12345', title: 'x\n\u0007'.repeat(80) + 'y'.repeat(200), part: 'evening' }).item.title.length, 100, 'title capped, control characters gone');
assert.ok(validateFailed({ part: 'evening', error: 'boom' }).ok && !validateFailed({ part: 'x' }).ok);

// ── the notes ──
const txt = publishedText(v.item);
assert.equal(txt, '<b>H.E.L.I.X. · Morning briefing is up</b>\nH.E.L.I.X. Morning Briefing · Fri 27 Nov 2026\nhttps://youtu.be/abcDEF12345\n4 min 31 s · unlisted');
assert.ok(publishedText({ ...v.item, title: '<script>' }).includes('&lt;script&gt;'), 'HTML is escaped');
const ft = failedText('special', 'the recording has no sound <on> it');
assert.ok(ft.startsWith('<b>H.E.L.I.X. · Release special FAILED</b>') && ft.includes('&lt;on&gt;'));
assert.equal(durWords(52), '52 s'); assert.equal(durWords(120), '2 min'); assert.equal(durWords(null), '');

// ── the list: dedupe by id, daily caps ──
let s = readStore(null); assert.deepEqual(s, { items: [], day: { date: null, sent: 0, failed: 0 } });
let r = addItem(s, v.item, '2026-11-27'); assert.ok(!r.duplicate && !r.capped); s = r.store; assert.equal(s.items.length, 1); assert.equal(s.day.sent, 1);
r = addItem(s, v.item, '2026-11-27'); assert.ok(r.duplicate, 'the same video id is listed and noted once');
for (let i = 0; i < DAY_CAP + 2; i++) s = addItem(s, { ...v.item, id: `id${String(i).padStart(9, '0')}` }, '2026-11-27').store;
assert.equal(s.day.sent, DAY_CAP); assert.ok(addItem(s, { ...v.item, id: 'zzzzzzzzzzz' }, '2026-11-27').capped);
assert.equal(addItem(s, { ...v.item, id: 'yyyyyyyyyyy' }, '2026-11-28').store.day.sent, 1, 'a new London day resets the cap');
let f = readStore(JSON.stringify(s)); for (let i = 0; i < FAIL_CAP; i++) f = addFailure(f, '2026-11-27').store;
assert.ok(addFailure(f, '2026-11-27').capped);
assert.equal(readStore('not json').items.length, 0);

// ── specials: rank-3 payrolls / CPI / rate decisions, 30-80 minutes after the print ──
const nfp = Date.parse('2026-12-04T13:30:00Z');
const week = [
  { date: '2026-12-04T13:30:00Z', country: 'USD', impact: 'High', title: 'Non-Farm Employment Change' },
  { date: '2026-12-04T13:30:00Z', country: 'USD', impact: 'High', title: 'Unemployment Rate' },
  { date: '2026-12-04T13:30:00Z', country: 'USD', impact: 'High', title: 'Average Hourly Earnings m/m' },
  { ms: nfp, ccy: 'CAD', rank: 3, event: 'Unemployment Rate' },
  { ms: nfp - 3600e3, country: 'EUR', impact: 'High', event: 'ECB President Lagarde Speaks' },
  { ms: nfp, country: 'GBP', impact: 'Medium', event: 'CPI y/y' },
  { ms: nfp, country: 'JPY', impact: 'High', event: 'BOJ Monetary Policy Meeting Minutes' },
];
assert.deepEqual(specialsDue(week, nfp + 20 * 60e3), [], 'too early');
let due = specialsDue(week, nfp + 35 * 60e3);
assert.equal(due.length, 1); assert.equal(due[0].ccy, 'USD'); assert.equal(due[0].key, '2026-12-04|USD|13:30'); assert.equal(due[0].name, 'Non-Farm Employment Change');
assert.deepEqual(specialsDue(week, nfp + 35 * 60e3, new Set([releaseKey(nfp, 'USD')])), [], 'one special per release');
assert.deepEqual(specialsDue(week, nfp + 90 * 60e3), [], 'too late');
due = specialsDue([{ ms: nfp, country: 'US', impact: 'High', event: 'Federal Funds Rate' }, { ms: nfp, country: 'US', impact: 'High', event: 'FOMC Statement' }, { ms: nfp + 5 * 60e3, country: 'GB', impact: 'High', event: 'Official Bank Rate' }], nfp + 40 * 60e3);
assert.equal(due.length, 2); assert.equal(due[0].name, 'Federal Funds Rate and FOMC Statement');
assert.equal(specialsDue([{ ms: nfp, country: 'US', impact: 'High', event: 'CPI m/m' }], nfp + 31 * 60e3).length, 1);
assert.deepEqual(specialsDue(null, nfp), []);
// Canada's and Australia's jobs reports earn their own special (a separate key from US payrolls at the same minute); other currencies' "Employment Change" does not
due = specialsDue([{ ms: nfp, country: 'US', impact: 'High', event: 'Non-Farm Employment Change' }, { ms: nfp, country: 'CA', impact: 'High', event: 'Employment Change' }, { ms: nfp, country: 'CA', impact: 'High', event: 'Unemployment Rate' }, { ms: nfp, country: 'AU', impact: 'High', event: 'Employment Change' }, { ms: nfp, country: 'GB', impact: 'High', event: 'Claimant Count Change' }, { ms: nfp, country: 'EU', impact: 'High', event: 'Employment Change q/q' }], nfp + 35 * 60e3);
assert.equal(due.length, 1, 'one programme for the minute');
assert.equal(due[0].ccy, 'USD'); assert.deepEqual(due[0].ccys, ['USD', 'CAD', 'AUD']); assert.equal(due[0].key, releaseKey(nfp, 'USD'));
assert.equal(due[0].name, "Non-Farm Employment Change, with Canada's Employment Change and Australia's Employment Change");
// published under any one of its currencies' keys: done
assert.deepEqual(specialsDue([{ ms: nfp, country: 'US', impact: 'High', event: 'Non-Farm Employment Change' }, { ms: nfp, country: 'CA', impact: 'High', event: 'Employment Change' }], nfp + 35 * 60e3, new Set([releaseKey(nfp, 'CAD')])), []);

// ── podcast ──
assert.ok(validateEpisode({ id: '2026-11-27-morning', title: 'Morning', part: 'morning', seconds: '300' }, 5000).ok);
assert.ok(!validateEpisode({ id: '../x', title: 'M', part: 'morning' }, 5000).ok && !validateEpisode({ id: '2026-11-27-m', title: 'M', part: 'morning' }, 10).ok);
// a replaced episode keeps its date (at) and gets a new rev, so its audio address changes and no player keeps the old copy (2026-12-28)
assert.notEqual(audioVer({ at: '2026-11-27T07:40:00Z' }), audioVer({ at: '2026-11-27T07:40:00Z', rev: '2026-12-28T14:22:00Z' }));
assert.equal(audioVer({ at: '2026-11-27T07:40:00Z' }), 'mwyo8gao');
const rss = podcastRss([{ id: '2026-11-27-morning', title: 'Fri <27>', part: 'morning', seconds: 300, bytes: 4000, at: '2026-11-27T07:40:00Z' }], 'https://h/api/helix/podcast/k');
assert.ok(rss.startsWith('<?xml') && rss.includes('url="https://h/api/helix/podcast/k/2026-11-27-morning.mp3?v=mwyo8gao"') && rss.includes('<itunes:duration>00:05:00</itunes:duration>') && rss.includes('Fri &lt;27&gt;') && rss.includes('<itunes:block>Yes'));

// ── auth ──
assert.ok(pushOk(undefined, '', true) && !pushOk(undefined, '', false), 'no secret: notes open (bounded), uploads closed');
assert.ok(pushOk('s3cret', 's3cret', false) && !pushOk('s3cre', 's3cret', true) && !pushOk(null, 's3cret', true));
assert.equal(feedKey({}), null); assert.equal(feedKey({ HELIX_PODCAST_KEY: 'abcdefghijklmnop1234' }), 'abcdefghijklmnop1234'); assert.equal(feedKey({ KV_WRITE_SECRET: 'x' }).length, 32);

// ── the routes, on a fake app ──
const routes = {}, app = { get: (p, ...h) => { routes[`GET ${p}`] = h; }, post: (p, ...h) => { routes[`POST ${p}`] = h; } };
const store = new Map(), sent = [];
const deps = { express: { json: () => (_q, _r, n) => n(), raw: () => (_q, _r, n) => n() }, kv: { get: async k => store.get(k) ?? null, put: async (k, val) => { store.set(k, val); } },
  ownerOnly: (_q, _r, n) => n(), tgSendAs: async (sender, text) => { sent.push([sender, text]); return true; }, londonDate: () => '2026-11-27',
  selfJson: async p => { assert.equal(p, '/api/events'); return week; }, r2: { configured: () => false } };
await mount(app, deps);
const call = async (key, req) => {
  const res = { code: 200, body: null, set() { return this; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }, end() { return this; }, send(b) { this.body = b; return this; } };
  const q = { get: h => (req.headers ?? {})[h.toLowerCase()], query: {}, params: {}, ...req };
  const hs = routes[key]; let i = 0; const next = async () => { const h = hs[i++]; if (h) await h(q, res, next); }; await next(); return res;
};
const prevSecret = process.env.KV_WRITE_SECRET; delete process.env.KV_WRITE_SECRET;
let res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'abcDEF12345', title: 'Morning', part: 'morning', seconds: 200 } });
assert.equal(res.code, 200); assert.ok(res.body.sent && !res.body.duplicate);
assert.equal(sent.length, 1); assert.equal(sent[0][0], 'helixBroadcast', 'its own sender (⚙ Alerts switch)');
assert.match(sent[0][1], /The Helix Letter \(read it\): https:\/\/\S+\/letter\?id=\d{4}-\d{2}-\d{2}-morning/, 'the morning note carries the Letter link'); assert.match(res.body.letter, /\/letter\?id=/);
res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'abcDEF12345', title: 'Morning', part: 'morning' } });
assert.ok(res.body.duplicate && !res.body.sent); assert.equal(sent.length, 1, 'a retried notify sends nothing');
res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'nope', title: 'x', part: 'morning' } }); assert.equal(res.code, 400);
// a note Telegram refused is marked unsent, and the laptop's repeat call sends it (6 Dec 2026: the week-ahead note never arrived)
{
  const tg0 = deps.tgSendAs; let fail = true;
  deps.tgSendAs = async (sender, text) => { if (fail) return false; sent.push([sender, text]); return true; };
  const n0 = sent.length;
  res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'wkaDEF12345', title: 'Week Ahead', part: 'weekahead' } });
  assert.ok(res.body.ok && !res.body.sent, 'refused by Telegram: not sent');
  assert.ok(JSON.parse(store.get(KV_KEY)).items.find(x => x.url?.includes('wkaDEF12345')).unsent, 'marked unsent');
  fail = false;
  res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'wkaDEF12345', title: 'Week Ahead', part: 'weekahead' } });
  assert.ok(res.body.duplicate && res.body.sent && res.body.resent, JSON.stringify(res.body)); assert.equal(sent.length, n0 + 1);
  assert.ok(!JSON.parse(store.get(KV_KEY)).items.find(x => x.url?.includes('wkaDEF12345')).unsent, 'cleared once sent');
  res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'wkaDEF12345', title: 'Week Ahead', part: 'weekahead' } });
  assert.ok(res.body.duplicate && !res.body.sent, 'sent once: a further retry sends nothing'); assert.equal(sent.length, n0 + 1);
  deps.tgSendAs = tg0; sent.splice(n0);
  const st = JSON.parse(store.get(KV_KEY)); st.items = st.items.filter(x => !x.url?.includes('wkaDEF12345')); st.day.sent -= 1; store.set(KV_KEY, JSON.stringify(st));
}
res = await call('POST /api/helix/broadcast-failed', { body: { part: 'evening', error: 'washed-out frames' } }); assert.ok(res.body.sent); assert.ok(sent[1][1].includes('Evening briefing FAILED'));
res = await call('GET /api/helix/broadcasts', { query: {} }); assert.equal(res.body.items.length, 1); assert.equal(res.body.items[0].url, 'https://youtu.be/abcDEF12345');
assert.ok(JSON.parse(store.get(KV_KEY)).items.length === 1);
res = await call('GET /api/helix/special-due', { query: { now: String(nfp + 35 * 60e3) } }); assert.equal(res.body.due.length, 1);
await call('POST /api/helix/broadcast-published', { body: { videoId: 'spcDEF12345', title: 'Special', part: 'special', releaseKey: '2026-12-04|USD|13:30' } });
res = await call('GET /api/helix/special-due', { query: { now: String(nfp + 35 * 60e3) } }); assert.equal(res.body.due.length, 0, 'a published special closes its release');
res = await call('POST /api/helix/podcast/episode', { query: { id: 'x12345', title: 't', part: 'morning' }, body: Buffer.alloc(5000) }); assert.equal(res.code, 503, 'no secret: open but bounded, so it gets as far as R2 (absent here)');
process.env.KV_WRITE_SECRET = 'top-secret-value';
res = await call('POST /api/helix/broadcast-published', { body: { videoId: 'eveDEF12345', title: 'Evening', part: 'evening' } }); assert.equal(res.code, 401, 'with a secret set, it is required');
res = await call('POST /api/helix/broadcast-published', { headers: { 'x-auth-token': 'top-secret-value' }, body: { videoId: 'eveDEF12345', title: 'Evening', part: 'evening' } }); assert.ok(res.body.sent);
res = await call('POST /api/helix/podcast/episode', { headers: { 'x-auth-token': 'top-secret-value' }, query: { id: 'x12345', title: 't', part: 'morning' }, body: Buffer.alloc(5000) }); assert.equal(res.code, 503, 'no R2: refused');

// REPLACE (owner, 6 Dec 2026): ?replace=1 with the secret overwrites the published episode under the same id: new audio and length, the original date, no second notice
{
  const objs = new Map(), auth = { 'x-auth-token': 'top-secret-value' }, mp3 = n => Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 4, 0, 0]), Buffer.alloc(n)]);
  deps.r2 = { configured: () => true, putBuffer: async (k, b) => { objs.set(k, b); }, getJSON: async k => (objs.has(k) ? JSON.parse(objs.get(k)) : null), putJSON: async (k, v) => { objs.set(k, JSON.stringify(v)); } };
  const q = (extra = {}) => ({ id: '2026-12-06-podcast-weekly', title: 'Weekly', part: 'podcast-weekly', seconds: '983', ...extra });
  const n0 = sent.length;
  res = await call('POST /api/helix/podcast/episode', { headers: auth, query: q(), body: mp3(5000) }); assert.equal(res.code, 201, JSON.stringify(res.body));
  const at0 = JSON.parse(objs.get('helix/podcast/index.json')).episodes[0].at;
  res = await call('POST /api/helix/podcast/episode', { headers: auth, query: q({ seconds: '990' }), body: mp3(6000) });
  assert.ok(res.body.duplicate, 'without replace a second upload changes nothing'); assert.equal(objs.get('helix/podcast/2026-12-06-podcast-weekly.mp3').length, 5006);
  res = await call('POST /api/helix/podcast/episode', { headers: { 'x-auth-token': 'wrong-token-value' }, query: q({ seconds: '990', replace: '1' }), body: mp3(7000) });
  assert.equal(res.code, 401, 'a wrong token cannot replace');
  { const k = process.env.KV_WRITE_SECRET; delete process.env.KV_WRITE_SECRET; process.env.HELIX_PODCAST_SECRET = 'podcast-secret-value';
    res = await call('POST /api/helix/podcast/episode', { headers: { 'x-auth-token': 'nope-not-it-at-all' }, query: q({ seconds: '990', replace: '1' }), body: mp3(7000) });
    assert.ok(!res.body?.replaced, 'no KV secret: open upload, but replace still needs the podcast secret');
    // production's set-up: no KV_WRITE_SECRET, the laptop sends HELIX_PODCAST_SECRET
    res = await call('POST /api/helix/podcast/episode', { headers: { 'x-auth-token': 'podcast-secret-value' }, query: q({ seconds: '990', replace: '1' }), body: mp3(7000) });
    process.env.KV_WRITE_SECRET = k; delete process.env.HELIX_PODCAST_SECRET; }
  assert.ok(res.body.replaced && !res.body.sent, JSON.stringify(res.body));
  assert.equal(objs.get('helix/podcast/2026-12-06-podcast-weekly.mp3').length, 7006, 'the audio is overwritten');
  const idx = JSON.parse(objs.get('helix/podcast/index.json')).episodes.filter(e => e.id === '2026-12-06-podcast-weekly');
  assert.equal(idx.length, 1, 'still one episode'); assert.equal(idx[0].seconds, 990); assert.equal(idx[0].at, at0, 'the original date is kept');
  assert.equal(JSON.parse(store.get(KV_KEY)).items.filter(x => x.id === 'pod-2026-12-06-podcast-weekly').length, 1);
  assert.equal(sent.length, n0 + 1, 'one notice for the first upload, none for the replace');
  deps.r2 = { configured: () => false };
}
res = await call('GET /api/helix/podcast/:key/feed.xml', { params: { key: 'wrong' } }); assert.equal(res.code, 404);
if (prevSecret == null) delete process.env.KV_WRITE_SECRET; else process.env.KV_WRITE_SECRET = prevSecret;
{ const { isMp3 } = await import('./helixBroadcast.js'); assert.ok(isMp3(Buffer.from([0x49,0x44,0x33,4,0,0])) && isMp3(Buffer.from([0xff,0xfb,0x90,0x64,0])) && !isMp3(Buffer.alloc(10)), 'MP3 sniff'); }
console.log('helixBroadcastCore: all tests passed');

// ── the week programmes (28 Nov 2026): the Sunday week ahead and the Saturday week in review are both published parts, with a podcast episode each ──
{
  const wa = validatePublished({ videoId: 'abcdefghijk', title: 'H.E.L.I.X. Week Ahead · 30 Nov – 4 Dec', part: 'weekahead' }, T);
  assert.ok(wa.ok && wa.item.part === 'weekahead', 'weekahead is a video part');
  assert.match(publishedText(wa.item), /Week ahead/);
  assert.ok(validatePublished({ videoId: 'abcdefghijk', title: 'H.E.L.I.X. Week in Review · week to Fri 27 Nov', part: 'weekly' }, T).ok);
  assert.ok(validateFailed({ part: 'weekahead', error: 'x' }).ok);
}
