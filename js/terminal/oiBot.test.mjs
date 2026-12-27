// node js/terminal/oiBot.test.mjs: the bot-trade markers on the OI Replay tab (oiBot.js). The canvas drawing is not run (no browser in the repo's tests).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as B from './oiBot.js';
import { wallSec, hhmm } from './oiReplayCore.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

const t0 = Date.parse('2026-10-14T13:50:00Z') / 1000;   // 14:50 London (BST)
const data = { slug: 'oi-hedge-bot', verdict: 'UNDERPOWERED', first: '2026-08-21', last: '2026-12-24', meanR: -0.05, lo: -0.2, hi: 0.1, n: 300, shiftedMeanR: -0.04,
  markets: { NQ: { '2026-10-14': { levels: { flip: 25000, cw: 25200, pw: 24900, pin: null, em: 150 }, trades: [
    { kind: 'B1', side: -1, level: 25000, tIn: t0, tOut: t0 + 1800, entry: 24990, stop: 25037.5, target: 24900, exit: 24900, why: 'target', R: 1.89 },
    { kind: 'C', side: 1, level: 24950, tIn: t0 + 3600, tOut: t0 + 5400, entry: 24920, stop: 24882.5, target: 24950, exit: 24882.5, why: 'stop', R: -1 }] }, '2026-10-15': { levels: { flip: null, cw: null, pw: null, pin: null, em: 140 }, trades: [] } } } };
ok(B.botData(data) === data && B.botData({ slug: 'x', markets: {} }) === null && B.botData(null) === null, 'only the study\'s own file is accepted');
ok(B.botDay(data, 'NAS100_USD', '2026-10-14').trades.length === 2 && B.botDay(data, 'NAS100_USD', '2026-10-13') === null && B.botDay(data, 'XAG/USD', '2026-10-14') === null, 'a day is found by the tab\'s market key; an uncovered market or day gives null');
// London wall time, and the replay clock: nothing of a trade is known before its entry, and no result before its exit
const all = B.botTradesAt(B.botDay(data, 'NAS100_USD', '2026-10-14'), Infinity, wallSec);
ok(hhmm(all[0].x1) === '14:50' && all.every(t => !t.open), 'times are put on the chart\'s London clock');
const w = wallSec(t0 * 1000);
ok(B.botTradesAt(B.botDay(data, 'NAS100_USD', '2026-10-14'), w - 60, wallSec).length === 0, 'before the entry minute the trade does not exist');
const mid = B.botTradesAt(B.botDay(data, 'NAS100_USD', '2026-10-14'), w + 600, wallSec);
ok(mid.length === 1 && mid[0].open === true, 'between entry and exit the trade is open');
const html = B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-14', T: w + 600, fmt: v => String(v), hhmm, wallSec, loaded: { from: '2026-10-01', to: '2026-10-31' } });
ok(html.includes('>open<') && !html.includes('1.89R') && !html.includes('target</td>'), 'an open trade shows no result in the panel');
const done = B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-14', fmt: v => String(v), hhmm, wallSec, loaded: { from: '2026-10-01', to: '2026-10-31' } });
ok(done.includes('+1.89R') && done.includes('−1.00R') && done.includes('sell · flip break') && done.includes('buy · pin'), 'finished trades show side, type and result');
ok(done.includes('<b>UNDERPOWERED</b>') && done.includes('300 trades') && done.includes('lines moved off the option levels') && done.includes('2 trades, +0.9R'), 'the study\'s verdict, its record and the shifted-line result sit beside every day\'s trades');
ok(B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-14', on: false }) === '' && B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-14', spot: false, fmt: String, hhmm, wallSec }).includes('Switch the candles to Spot'), 'off hides the block; futures candles say why no trade is drawn');
ok(B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-15', fmt: String, hhmm, wallSec }).includes('No trade on this day') && B.botSideHtml({ data, pair: 'NAS100_USD', date: '2026-10-16', fmt: String, hhmm, wallSec }).includes('not in the backtest'), 'a day with no trade and a day left out read differently');
const tl = B.botTally(data, 'NAS100_USD', '2026-10-01', '2026-10-31'); ok(tl.n === 2 && Math.abs(tl.sum - 0.89) < 1e-9 && tl.wins === 1 && tl.days === 2, 'tally over the loaded days');
// wiring and promises
const src = read('js/terminal/oiBot.js').replace(/^\s*\/\/.*$/gm, ''), view = read('js/terminal/oiReplayView.js');
ok(!/\bfetch\b|getJson|XMLHttpRequest|sendBeacon|WebSocket/.test(src), 'the marker file makes no request: it cannot place an order');
ok(view.includes('getJson(B.BOT_URL)') && view.includes('data-opt="bot"') && view.includes("cfg.bot && bot && cfg.source !== 'futures'") && view.includes('B.botSideHtml('), 'the tab loads the study file once, has a switch, and draws on spot candles only');
const f = path.join(ROOT, 'analysis/output/oi-hedge-bot/trades.json');
if (fs.existsSync(f)) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8')), res = JSON.parse(read('analysis/output/oi-hedge-bot/results.json'));
  ok(B.botData(j) && j.verdict === res.verdict && j.n === res.primary.n && j.meanR === res.primary.est, 'the committed trade file carries the study\'s own verdict and numbers');
  const ts = Object.values(j.markets).flatMap(m => Object.values(m)).flatMap(d => d.trades);
  ok(ts.length === j.n && ts.every(t => t.tOut >= t.tIn && [1, -1].includes(t.side) && B.KINDS[t.kind] && (t.side === 1 ? t.stop < t.entry && t.target > t.entry : t.stop > t.entry && t.target < t.entry)), 'every trade has its stop behind it and its target ahead');
}
console.log(`oiBot: ${n} checks passed`);
