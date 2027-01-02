// Tests for js/marketBoards.js.   node js/marketBoards.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { yieldBoard, changeCorr, creditBoard, liquidityBoard, xccyBasis, basisBoard, termPremium, worldStress, pctile, overnightToPolicy } from './marketBoards.js';
import { netLiquidityBn } from './netLiquidity.js';
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log('FAIL', name); throw e; } };
const days = (k, f, start = Date.parse('2026-01-01')) => Array.from({ length: k }, (_, i) => ({ date: new Date(start + i * 864e5).toISOString().slice(0, 10), value: f(i) }));
t('cross-currency basis matches the study\'s own rows (scripts/xccy-basis/build.py)', () => {
  const lines = readFileSync(new URL('../analysis/output/xccy-basis/basis_daily.csv', import.meta.url), 'utf8').trim().split(/\r?\n/)   /* \r?: a CRLF checkout left '\r' on the last column's name ('pair'), so every row read pair undefined */, h = lines[0].split(','), ix = k => h.indexOf(k);
  let checked = 0;
  for (const l of lines.slice(1, 4000).filter((_, i) => i % 97 === 0)) {
    const c = l.split(','), pair = c[ix('pair')], b = +c[ix('basis_live')]; if (!Number.isFinite(b)) continue;
    const fxb = pair === 'gbp' ? 365 : 360, got = xccyBasis(+c[ix('F')], +c[ix('S')], +c[ix('t_days')], +c[ix('r_usd_live')], +c[ix('r_fx_live')], fxb);
    assert.ok(Math.abs(got - b) < 3, `${c[0]} ${pair}: ${got} vs ${b}`); checked++;   // the study takes the median over minutes; one F, S pair is within a few bp
  }
  assert.ok(checked >= 20);
  const bb = basisBoard({ asOf: 'x', legs: { EUR: { F: 1.0912, S: 1.0880, t: 60, contract: '2026-12' }, JPY: { F: 0.0070, S: 0.0069, t: 60 } } }, { USD: 3.9, EUR: 2.0, JPY: 0.5 });
  assert.ok(Number.isFinite(bb.rows.find(r => r.ccy === 'EUR').basis)); assert.equal(bb.rows.find(r => r.ccy === 'GBP').basis, null);
});
t('yield board: gaps to the US, changes, the currency link', () => {
  const us = { y2: days(80, i => 4 + i * 0.001), y10: days(80, () => 4.5) }, de2 = days(80, i => 2 + i * 0.004);
  const eurusd = days(80, i => 1.1 * (1 + i * 0.0006));
  const b = yieldBoard({ USD: us, EUR: { y2: de2, y10: days(80, () => 2.6) } }, { EUR: eurusd });
  const de = b.rows.find(r => r.ccy === 'EUR'); assert.equal(de.gapChg20d, 6); assert.equal(de.slope, Math.round((2.6 - de.y2) * 1000) / 10); assert.ok(de.fxChg20d > 0);
  assert.equal(b.rows.find(r => r.ccy === 'USD').gapToUs, null); assert.equal(b.rows.find(r => r.ccy === 'JPY').y2, null);
  // the 10y gap is taken on the issuer's own last date, not against a later Treasury print
  const u10 = days(80, i => 4 + i * 0.01), au = days(74, () => 4.5), g = yieldBoard({ USD: { y2: us.y2, y10: u10 }, AUD: { y2: au, y10: au } }).rows.find(r => r.ccy === 'AUD');
  assert.equal(g.gap10AsOf, au.at(-1).date); assert.equal(g.gap10ToUs, -23);
  // 2026-12-29: "20d" is 20 sessions (prints) site-wide, no longer 28 calendar days; this fixture prints every calendar day, so 20 prints = 20 days
  assert.equal(g.gap10Chg20d, -20);
  assert.deepEqual([g.gap10Own20d, g.gap10Us20d, g.gap10From20d], [0, 20, au.at(-21).date], 'the two halves of the move, on the gap\'s own dates');
  const a = days(60, i => Math.sin(i)), bb = a.map(p => ({ ...p, value: p.value * 2 })); assert.equal(changeCorr(a, bb), 1);
});
t('credit board: bp, changes, percentiles and the state', () => {
  const hy = days(300, i => (i < 280 ? 3 : 3 + (i - 279) * 0.05)); const b = creditBoard({ BAMLH0A0HYM2: hy });
  const r = b.rows.find(x => x.id === 'BAMLH0A0HYM2'); assert.equal(r.oas, 400); assert.equal(r.chg20d, 100); assert.equal(r.pctile1y, 100); assert.equal(b.state, 'stress');
  assert.equal(pctile(days(10, i => i)), null);
  // top decile of a calm year but under the 450bp floor and not moving fast: widening, not stress (HY 376bp, +56bp, 1y pct 99 on 2026-12-11)
  const calm = days(300, i => (i < 280 ? 3.1 : 3.2 + (i - 279) * 0.0275)), c = creditBoard({ BAMLH0A0HYM2: calm }), ch = c.rows.find(x => x.id === 'BAMLH0A0HYM2');
  assert.ok(ch.oas < 450 && ch.chg20d < 75 && ch.pctile1y >= 90, JSON.stringify(ch)); assert.equal(c.state, 'widening'); assert.match(c.stateWhy, /below the 450bp floor/);
  const wide = creditBoard({ BAMLH0A0HYM2: days(300, i => (i < 280 ? 4.2 : 4.3 + (i - 279) * 0.02)) });
  assert.equal(wide.state, 'stress', 'top decile and above the floor');
  // the "5y" percentile states the window it really had: 300 daily prints = 0.8 years, not 5
  assert.deepEqual(r.pctile5yWindow, { n: 300, from: '2026-01-01', years: 0.8, full: false }); assert.match(b.label, /0\.8 years \(from 2026-01-01\), not 5 years/);
});
t('liquidity board: net liquidity and its state', () => {
  const w = k => days(30, () => k, Date.parse('2026-01-07')).map((p, i) => ({ ...p, date: new Date(Date.parse('2026-01-07') + i * 7 * 864e5).toISOString().slice(0, 10) }));
  const WALCL = w(7_000_000).map((p, i) => ({ ...p, value: 7_000_000 - i * 60_000 })), WTREGEN = w(800_000), RRP = days(220, () => 100);
  const b = liquidityBoard({ WALCL, WTREGEN, RRPONTSYD: RRP, WRESBAL: w(3_200_000) });
  assert.equal(b.items[0].label, 'Net liquidity'); assert.equal(b.items[0].chg4w, -240); assert.equal(b.state, 'draining');
});
t('term premium and the World stress strip', () => {
  const tp = termPremium(days(100, i => 0.5 + i * 0.005), days(100, () => 4.4)); assert.equal(tp.chg20d, 10); assert.equal(tp.expectations, +(4.4 - tp.value).toFixed(2));
  const calm = worldStress({ risk: { level: 'CALM', active: 0, available: 6 }, credit: { state: 'normal', rows: [] }, em: { stress: { level: 'calm', z: 0.2 } } });
  assert.equal(calm.overall, 'calm'); assert.equal(calm.tiles.length, 3);
  const bad = worldStress({ risk: { level: 'RISK_OFF', active: 4, available: 6 }, credit: { state: 'stress', rows: [{ id: 'BAMLH0A0HYM2', oas: 520, chg20d: 90 }] } });
  assert.equal(bad.overall, 'stress'); assert.match(bad.tiles[1].detail, /HY 520bp \(\+90 in 20d\)/);
  assert.equal(worldStress({}).overall, null);
  // BIS policy rates lag a few days: the cycle tile says how old they are
  const cyc = worldStress({ cycle: { asOf: '2026-12', asOfDay: '2026-12-08', summary: { banks: 38, hiking: 1, cutting: 3 } } }).tiles.find(x => x.id === 'cycle');
  assert.match(cyc.detail, /BIS, as of 2026-12-08/);
});
t('liquidity board names which TGA it shows and the percentile window', () => {
  const wk = (k, v) => Array.from({ length: k }, (_, i) => ({ date: new Date(Date.parse('2024-01-03') + i * 7 * 864e5).toISOString().slice(0, 10), value: v }));
  const b = liquidityBoard({ WALCL: wk(60, 6_743_107), WTREGEN: wk(60, 867_519), RRPONTSYD: days(500, () => 0.281, Date.parse('2024-01-01')), WRESBAL: wk(60, 2_992_295) });
  const tga = b.items.find(i => /^Treasury cash \(TGA/.test(i.label));
  assert.equal(tga.label, 'Treasury cash (TGA, H.4.1 week average)'); assert.equal(tga.value, 867.5);
  assert.match(b.label, /week average/); assert.match(b.label, /percentile = last 5 years/);
  assert.equal(b.items[0].value, 5875.3);
});
t('liquidity board: net liquidity is js/netLiquidity.js netLiquidityBn (RRP in $bn counts at full weight)', () => {
  const wk = (k, v) => Array.from({ length: k }, (_, i) => ({ date: new Date(Date.parse('2022-01-05') + i * 7 * 864e5).toISOString().slice(0, 10), value: v }));
  // 2022-sized RRP: $2,200bn. A mixed-unit copy (RRP subtracted from $M) would read ~8,200 instead of ~6,000
  const b = liquidityBoard({ WALCL: wk(30, 8_600_000), WTREGEN: wk(30, 400_000), RRPONTSYD: days(220, () => 2_200, Date.parse('2022-01-01')), WRESBAL: wk(30, 3_000_000) });
  assert.equal(b.items[0].value, +netLiquidityBn(8_600_000, 400_000, 2_200).toFixed(1)); assert.equal(b.items[0].value, 6000);
});
t('yield board: the slope uses the latest date both legs have (2y one print behind the 10y)', () => {
  const y2 = [{ date: '2026-12-08', value: 4.80 }];
  const y10 = [{ date: '2026-12-08', value: 4.98 }, { date: '2026-12-09', value: 4.89 }];
  const r = yieldBoard({ USD: { y2, y10 } }).rows.find(x => x.ccy === 'USD');
  assert.equal(r.slope, 18);            // 4.98 - 4.80 on 8 Dec, not 4.89 - 4.80 = 9bp across two dates
  assert.equal(r.asOf, '2026-12-08');
  assert.equal(r.y10, 4.89);            // the level shown is still the latest 10y
});
t('yield board: the curve direction and the gap move are computed and worded (2026-12-11: 2y +32, 10y +4 read as "steepening")', () => {
  // 2y up 32bp and 10y up 4bp over 20 observations: the curve flattened 28bp
  const y2 = days(30, i => (i < 9 ? 4.50 : 4.50 + (i - 9) * 0.016)), y10 = days(30, i => (i < 9 ? 4.88 : 4.88 + (i - 9) * 0.002));
  const usr = yieldBoard({ USD: { y2, y10 } }).rows.find(x => x.ccy === 'USD');
  assert.equal(usr.chgSlope20d, -28); assert.match(usr.curve20d, /^2s10s flattened 28bp from 2026-01-10 to 2026-01-30$/);
  // EUR 2y gap to the US from -168.5 to -185.4 (the gap moved toward the dollar): never 'narrowed'
  const us2 = days(30, () => 4.80), de2 = days(30, i => (i < 10 ? 4.80 - 1.685 : 4.80 - 1.854));
  const eu = yieldBoard({ USD: { y2: us2, y10: days(30, () => 5) }, EUR: { y2: de2, y10: days(30, () => 2.7) } }).rows.find(x => x.ccy === 'EUR');
  assert.equal(eu.gapChg20d, -16.9); assert.match(eu.gapMove20d, /moved 16.9bp in USD's favour/); assert.doesNotMatch(eu.gapMove20d, /narrow|widen/);
  // a steepening and a short history
  const st = yieldBoard({ USD: { y2: days(30, () => 4), y10: days(30, i => 4 + i * 0.01) } }).rows.find(x => x.ccy === 'USD');
  assert.match(st.curve20d, /steepened 20bp/);
  assert.equal(yieldBoard({ USD: { y2: days(10, () => 4), y10: days(10, () => 4.5) } }).rows.find(x => x.ccy === 'USD').chgSlope20d, undefined);
});
// 2026-12-29: the owner's review set ONE "20d" for yields site-wide: 20 trading sessions (prints), the core rates read's d20. This test pinned the 28-calendar-day
// rule of 2026-12-12 (+3); the same fixture now reads -2, the figure 20 prints back gives.
t('yield board: "20d" is 20 sessions (prints) before the last print, the rates read\'s definition, not 28 calendar days', () => {
  const pts = [['2026-11-09', 4.56], ['2026-11-10', 4.73], ['2026-11-11', 4.75], ...Array.from({ length: 21 }, (_, i) => [new Date(Date.parse('2026-11-12') + i * 864e5).toISOString().slice(0, 10), 4.8]), ['2026-12-09', 4.78]];
  const y2 = pts.map(([date, value]) => ({ date, value }));
  const b = yieldBoard({ USD: { y2, y10: y2 } });
  assert.equal(b.rows.find(r => r.ccy === 'USD').chg2y20d, -2);   // 12-09 4.78 vs 20 prints back (4.80); 28 calendar days before (11-11, 4.75) would say +3
  assert.equal(b.rows.find(r => r.ccy === 'USD').chg2y20dFrom, y2.at(-21).date);
});
t('overnightToPolicy: a hike after the fixing\'s date is added (SOFR 3.91 on 12-09, range top 4.00 -> 4.25 on 12-10)', () => {
  const sofr = [{ date: '2026-12-08', value: 3.92 }, { date: '2026-12-09', value: 3.91 }], top = [{ date: '2026-12-09', value: 4 }, { date: '2026-12-10', value: 4.25 }];
  assert.deepEqual(overnightToPolicy(sofr, top), { value: 4.16, date: '2026-12-09', adjBp: 25, policyDate: '2026-12-10' });
  assert.equal(overnightToPolicy([...sofr, { date: '2026-12-10', value: 4.15 }], top).adjBp, 0, 'a fixing after the move: as published');
  assert.equal(overnightToPolicy(sofr, [{ date: '2026-12-01', value: 4 }]).value, 3.91);
  assert.equal(overnightToPolicy([], top), null);
});
console.log(`marketBoards: ${n} tests passed`);

// 2026-12-29: the reverse repo balance read 0.8, 0.9 and 1 on one page; a balance under $10bn keeps two decimals
{ // liquidityBoard keeps two decimals on a balance under 10
  const { liquidityBoard } = await import('./marketBoards.js');
  const w = (v, n = 30) => Array.from({ length: n }, (_, i) => ({ date: `2026-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, value: v }));
  const lb = liquidityBoard({ WALCL: w(6758063), WTREGEN: w(900374), RRPONTSYD: w(0.845, 70), WRESBAL: w(2950400) });
  assert.equal(lb.items.find(i => i.label === 'Reverse repo').value, 0.85); assert.equal(lb.items.find(i => i.label === 'Bank reserves').value, 2950.4);
}
{
  // the credit rows carry the year's peak and its date; net liquidity carries the sum it is made of, on its own day (panel review, 1 Jan 2027)
  const { creditBoard, liquidityBoard } = await import('./marketBoards.js'), day = i => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const hy = Array.from({ length: 60 }, (_, i) => ({ date: day(i), value: i === 40 ? 3.91 : 3.5 })), r = creditBoard({ BAMLH0A0HYM2: hy }).rows.find(x => x.id === 'BAMLH0A0HYM2'); assert.deepEqual(r.hi1y, { bp: 391, date: day(40) });
  const wk = v => Array.from({ length: 8 }, (_, i) => ({ date: day(i * 7), value: v })), rrp = Array.from({ length: 52 }, (_, i) => ({ date: day(i), value: i > 49 ? 22.3 : 0.6 })), n = liquidityBoard({ WALCL: wk(6750637), WTREGEN: wk(899430), RRPONTSYD: rrp, WRESBAL: wk(2962000) }).items[0];
  assert.deepEqual(n.parts, { date: day(49), assets: 6750.6, tga: 899.4, rrp: 0.6 }); assert.ok(Math.abs(n.parts.assets - n.parts.tga - n.parts.rrp - n.value) < 0.2, 'the printed steps add up to the printed total');
}
