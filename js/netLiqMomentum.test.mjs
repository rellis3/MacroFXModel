// node js/netLiqMomentum.test.mjs — weekly-print net-liquidity momentum for the live liquidity gate.
import { netLiqWeeklyMomentum, netLiqMomentumZ, NETLIQ_MOMENTUM_DEFAULTS, describeLiquidity } from './netLiqMomentum.js';

let fail = 0;
const ok = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!cond) fail++; };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const iso = (d) => d.toISOString().slice(0, 10);

// 80 weeks of Wednesday prints at real magnitudes (WALCL/TGA $M, RRP $B daily).
const start = new Date('2025-01-01T00:00:00Z');   // a Wednesday
const walcl = new Map(), wtregen = new Map(), rrpon = new Map();
const weds = [];
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
for (let k = 0; k < 80; k++) {
  const d = new Date(start); d.setUTCDate(d.getUTCDate() + 7 * k); weds.push(iso(d));
  walcl.set(iso(d), 6_700_000 + 20_000 * rnd() + 1_000 * k);
  wtregen.set(iso(d), 850_000 + 30_000 * rnd());
}
const days = [];
for (let t = new Date(start); t <= new Date('2026-07-31T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1)) {
  const dow = t.getUTCDay(); if (dow === 0 || dow === 6) continue;
  days.push(iso(t)); rrpon.set(iso(t), 2_000 + 50 * rnd());   // RRP in $bn at 2022-like size: must count at full weight
}
const fred = { walcl, wtregen, rrpon };

const rows = netLiqWeeklyMomentum(fred);
ok('one row per WALCL print', rows.length === 80);
const r1 = rows[1];
const net = (i) => walcl.get(weds[i]) / 1000 - wtregen.get(weds[i]) / 1000 - rrpon.get(weds[i]);
ok('net in $bn with RRP at full weight', near(rows[0].netBn, net(0), 1e-9), String(rows[0].netBn));
ok('change is between successive weekly prints', near(r1.chg, (net(1) - net(0)) / Math.abs(net(0))));
ok('z is NaN before minWindow weekly changes', !Number.isFinite(rows[NETLIQ_MOMENTUM_DEFAULTS.minWindow].z) && Number.isFinite(rows[NETLIQ_MOMENTUM_DEFAULTS.minWindow + 1].z));

// causal: z of row i uses only changes before i
const i = 60, prior = rows.slice(i - 52, i).map(r => r.chg);
const mu = prior.reduce((s, v) => s + v, 0) / prior.length, sd = Math.sqrt(prior.reduce((s, v) => s + (v - mu) ** 2, 0) / prior.length);
ok('z against the previous 52 weekly changes only', near(rows[i].z, (rows[i].chg - mu) / sd, 1e-9));

// daily: held constant between prints, effective two calendar days after the Wednesday (Friday)
const z = netLiqMomentumZ(fred, days);
const at = (d) => z[days.indexOf(d)];
const w = weds[60], thu = iso(new Date(Date.parse(w) + 86400e3)), fri = iso(new Date(Date.parse(w) + 2 * 86400e3));
const nextWed = weds[61], nextThu = iso(new Date(Date.parse(nextWed) + 86400e3));
ok('Wednesday and Thursday still show the previous print', near(at(w), rows[59].z) && near(at(thu), rows[59].z));
ok('Friday after the print switches to it', near(at(fri), rows[60].z));
ok('held through to the next Thursday', near(at(nextWed), rows[60].z) && near(at(nextThu), rows[60].z));
// the point of the redesign: the value changes at most once a week, so no weekday carries the signal
let changes = 0; for (let k = 1; k < z.length; k++) if (Number.isFinite(z[k]) && Number.isFinite(z[k - 1]) && z[k] !== z[k - 1]) changes++;
const weeksSpanned = rows.filter(r => Number.isFinite(r.z)).length;
ok('daily z changes at most once per weekly print', changes <= weeksSpanned, `${changes} changes, ${weeksSpanned} prints`);
ok('weeks option: 4-week change', near(netLiqWeeklyMomentum(fred, { weeks: 4 })[10].chg, (net(10) - net(6)) / Math.abs(net(6))));
ok('missing inputs give NaN, no throw', netLiqMomentumZ({}, days).every(v => !Number.isFinite(v)));

// Wiring: the live gate route uses this line and carries an evidence tag that resolves in the Evidence Book.
const fs = await import('node:fs');
const { DESK_EVIDENCE } = await import('./deskEvidence.js');
const server = fs.readFileSync(new URL('../server.js', import.meta.url), 'utf8');
const live = server.slice(server.indexOf("app.get('/api/liquidity-gate/live'"), server.indexOf("app.get('/api/oanda_stream'"));
ok('live gate route uses the weekly-print line', /_netLiqMomentumZ\(fredRaw, dates\)/.test(live) && !/computeNetLiqZ\(/.test(live));
ok('live gate route carries evidenceStatus and evidence', /evidenceStatus: 'untested'/.test(live) && /evidence \}\)/.test(live));
const ids = JSON.parse(server.match(/const LIQ_GATE_EVIDENCE_IDS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
ok('every evidence id is in the Evidence Book', ids.every(id => DESK_EVIDENCE.some(e => e.id === id)), ids.join(', '));

// Information only (owner 2026-12-12): the reading describes; nothing in it can block or veto.
const dFlat = describeLiquidity({ netliqZ: 0.004, curveZ: -1.69, creditZ: -1.47 });
ok('flat momentum reads as normal pace, not BLOCKED', dFlat.netliq === 'flat' && /normal pace/.test(dFlat.reading) && !/BLOCKED/.test(JSON.stringify(dFlat)));
ok('no verdict fields in the reading', !('gate1' in dFlat) && !('gate2Pass' in dFlat) && !('composite' in dFlat) && /information only/.test(dFlat.role));
const dUp = describeLiquidity({ netliqZ: 1.2, curveZ: 0.5, creditZ: 0.3 });
ok('rising with curve and credit the same way', dUp.netliq === 'rising' && dUp.sameWay === 2 && /point the same way/.test(dUp.reading));
const dDn = describeLiquidity({ netliqZ: -0.9, curveZ: 0.5, creditZ: -0.3 });
ok('falling, one of two the same way', dDn.netliq === 'falling' && dDn.sameWay === 1);
ok('missing z reads not available', describeLiquidity({}).netliq === null && /not available/.test(describeLiquidity({}).reading));
ok('threshold option', describeLiquidity({ netliqZ: 0.3 }, { threshold: 0.5 }).netliq === 'flat');
ok('live route serves no gate verdicts', !/gate1|gate2Pass|composite:|'BLOCKED'/.test(live) && /_describeLiquidity\(zs/.test(live) && /role: _LIQ_READING_ROLE/.test(live));
// No reader acts on the old verdict any more.
for (const f of ['js/globalReadInputs.js', 'js/globalReadCore.js', 'js/newsletterTermV2.js', 'js/deskApp.js', 'bot-config.html']) {
  let src = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  if (f === 'bot-config.html') src = src.slice(src.indexOf('function _lgOiOverlay'), src.indexOf('window.lgLoadLive'));   // the liquidity tab only (other bots have their own gate1)
  ok(`${f} does not act on the gate verdict`, !/composite === 'BLOCKED'|liquidityBlocked \?|\.gate1\b|gate2Pass/.test(src));
}

console.log(fail ? `\n${fail} FAILED` : '\nall passed');
process.exit(fail ? 1 : 0);
