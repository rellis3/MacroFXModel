// js/paperBookReaders.test.mjs: WHO MAY READ THE DESK'S PAPER BOOK (2026-12-23).   node js/paperBookReaders.test.mjs
// The stored desk run (_drLoad, _dsRunFor) carries the Head's OWN sides, which are a scored paper record. Everything a reader sees must go through _drPublic (js/deskPublic.js):
// the site's one bias system. On 23 December the evening edition and the Ask agent were found reading the stored run, and the evening edition printed "GBP/AUD long" on a day the
// site said SHORT. This test fails when a new function in server.js reads the stored run without _drPublic. If yours prints or says anything about a market's side: use _drPublic.
// If it really is the paper record (scoring, paper trades, alerts on the paper plan) or reads no side at all, add it here with the reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const ALLOWED = {
  _drLoad: 'the loader itself', _dsRunFor: 'the loader itself',
  _deskRun: 'yesterday\'s own book, for the desk\'s own continuity',
  _dsScore: 'scores the paper book (prereg); the published calls are scored beside it through _drPublic', _ascScoreDate: 'scores the analysts', _trBuildDay: 'the thesis record of the paper book',
  _dppBuildDay: 'paper trades', _duRun: 'session updates of the paper book; its global line is _drPublic', _bkrBook: 'factor exposure of the paper book', _dfRun: 'the scored day forecast\'s fixed input',
  _abDeskCalls: 'scores the paper book against asset bias on the same window (gradeVersus); only totals are served, no day\'s side',
  _twTick: 'the trade watcher\'s alerts on the paper plan', _mlBook: 'forecast lines only, no side', _askScoredDaysRead: 'through _drPublic for every day the site had its own calls', _swCompute: 'the paper book held as swings', _hsBuild: 'the analysts\' reports; the calls come from _drPublic', _pvdRunWeekBefore: 'the desk\'s currency lean against what is priced, said to be the desk\'s',
  'GET /api/desk-bias-record': 'the desk\'s own currency leans, scored', 'GET /api/desk-run': 'serves _drPublic; the stored run only to the owner with ?own=1', 'GET /api/desk-score': 'the paper book\'s score page',
  'POST /api/analyst-scorecard/backfill': 'scores the analysts', 'GET /api/desk-risk': 'risk of the paper book, labelled', 'GET /api/desk-journal': 'the owner\'s trades against the paper book', 'GET /api/desk-history': 'the tone is _drPublic\'s; the rest is the desk\'s currency leans and score',
  'GET /api/desk-quality': 'data quality only', 'GET /api/desk-update': 'the session updates of the paper book; no screen takes a side from it (callOfRecord.js)', 'GET /api/priced-vs-desk': 'the desk\'s currency lean against what is priced, said to be the desk\'s',
  'GET /api/desk-run/roles': 'the latest run held in memory at boot, served through _drPublic', 'GET /api/desk-swing-track': 'the paper book held as swings, and the timing of the session updates',
  'GET /api/core/morning-replay': '_drPublic for every run that has the site\'s calls; an older run as stored', 'GET /api/core/morning-replay/beats': 'the same', 'GET /api/core/morning-sim': 'the same',
  'GET /api/oi-tiers/export': 'the call is _drPublic\'s, the plan levels are the paper plan',
};
export function readersIn(src) {
  const out = []; let owner = '(top)';
  src.split(/\r?\n/).forEach((l, i) => {
    const f = l.match(/^(?:async )?function (\w+)/) ?? l.match(/^const (\w+) = (?:async )?(?:\(|\w+ =>)/), r = l.match(/^app\.(get|post|put|delete)\(\s*['"`]([^'"`]+)/);
    if (f) owner = f[1]; else if (r) owner = `${r[1].toUpperCase()} ${r[2]}`; else if (/^(?:setInterval|setTimeout|\w+\.schedule)\(/.test(l)) owner = `timer at "${l.slice(0, 60)}"`;
    if (/\b(?:_drLoad|_dsRunFor)\(/.test(l) && !/_drPublic\((?:await )?_drLoad\(|_drLoad\([^)]*\)\.then\(_drPublic\)|^\s*\/\//.test(l)) out.push({ owner, line: i + 1, text: l.trim().slice(0, 120) });
  });
  return out;
}
test('every reader of the stored desk run is known, with its reason; a new one must use _drPublic', () => {
  const bad = readersIn(fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8')).filter(x => !ALLOWED[x.owner]);
  assert.deepEqual(bad.map(x => `server.js:${x.line} ${x.owner}: ${x.text}`), [], 'reads the desk\'s paper book: use _drPublic (js/deskPublic.js), or list it in js/paperBookReaders.test.mjs with the reason');
});
test('no reason is kept for a reader that is gone', () => {
  const used = new Set(readersIn(fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8')).map(x => x.owner)); assert.deepEqual(Object.keys(ALLOWED).filter(k => !used.has(k)), []);
});
test('the guard sees a raw read and passes a filtered one', () => {
  assert.equal(readersIn('async function _new(d) {\n  const run = await _drLoad(d);\n}').length, 1);
  assert.equal(readersIn('async function _new(d) {\n  const run = await _drPublic(await _drLoad(d));\n}').length, 0);
});
