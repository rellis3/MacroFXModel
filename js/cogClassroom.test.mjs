// node js/cogClassroom.test.mjs: the private COG Classroom link opens three classes and nothing else.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CLASSES, EXPIRES, parse, keyOk, guestPlayer, homePage, makeCogClassroom } from './cogClassroom.js';

const root = fileURLToPath(new URL('..', import.meta.url)), K = 'test-key-test-key-test-key', sha = crypto.createHash('sha256').update(K).digest('hex');
assert.ok(keyOk(K, sha)); assert.ok(!keyOk(K)); assert.ok(!keyOk('', sha));

for (const c of CLASSES) for (const f of ['.json', '.timing.json']) assert.ok(fs.existsSync(`${root}/theory-lab/class/${c.slug}${f}`), c.slug + f);
for (const p of ['/class/index.json', '/class/cog-bonds-and-the-curve.json', '/class/audio/manifest.json', '/class/../../server.js', '/class/%2e%2e/index.json', '/class/cog-what-moves-markets.m4a', '/hub.html', '//'])
  assert.equal(parse(`/cog-classroom/${K}${p}`), null, p);

const html = guestPlayer(fs.readFileSync(`${root}/theory-lab/class.html`, 'utf8'));
assert.ok(!/topbar|DESK:|index\.html|hub\.html|"assets\//.test(html), 'a link into the site is left'); assert.ok(html.includes('id="cl-lesson"') && html.includes('/theory-lab/assets/class.js'));
assert.equal((homePage().match(/class="tl-card"/g) || []).length, 3);

const t0 = Date.parse(EXPIRES) - 1000;
async function ask(path, { now = t0, key = K } = {}) {
  const out = { code: 200 }, res = { set: () => res, status: c => (out.code = c, res), type: () => res, send: b => (out.body = b, res), json: b => (out.body = b, res), redirect: (c, u) => { out.code = c; out.to = u; }, sendFile: () => { out.audio = true; } };
  const req = { path: `/cog-classroom/${key}${path}` };
  await makeCogClassroom({ root, sha, now: () => now, audio: r => { out.audio = r.url; } })(req, res, e => { throw e; });
  return out;
}
assert.equal((await ask('/')).code, 200); assert.equal((await ask('')).to, `/cog-classroom/${K}/`);
const s = await ask(`/class/${CLASSES[0].slug}.json`); assert.equal(s.body.slug, CLASSES[0].slug); assert.ok(!('sources' in s.body));
assert.ok((await ask(`/class/audio/${CLASSES[0].slug}.m4a`)).audio);
assert.equal((await ask('/', { key: 'wrong-key-wrong-key-wrong' })).code, 404);
assert.equal((await ask('/', { now: Date.parse(EXPIRES) })).code, 404, 'still open after its end date');
console.log('cogClassroom: the link opens three classes and nothing else, and ends on its date');
