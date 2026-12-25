// Synthetic tests for js/macroChain.js. No network, no clock.
//   node js/macroChain.test.mjs
import { CHAIN_NODES, CHAIN_LINKS, nodeDelta, evaluateChain, summariseChain, chainForPrompt, CHAIN_WINDOW_DAYS, CHAIN_WINDOWS, CHAIN_WINDOW_KEYS, scaledFloor, tintStrength, leanOf, setLiveFrozen, isLiveFrozen } from './macroChain.js';

let failures = 0;
const ok = (n, c, e = '') => { console.log(`  ${c ? '✓' : '✗ FAIL'} ${n}${e ? '  ' + e : ''}`); if (!c) failures++; };

// A daily series: 30 calendar days ending 2026-09-10, linear from `from` to `to`.
const series = (from, to, days = 30, end = '2026-09-10') => {
  const endT = Date.parse(end);
  return Array.from({ length: days }, (_, i) => ({
    date: new Date(endT - (days - 1 - i) * 864e5).toISOString().slice(0, 10),
    value: from + (to - from) * i / (days - 1),
  }));
};

console.log('[spec integrity]');
{
  ok('every link points at two known nodes', CHAIN_LINKS.every(l => CHAIN_NODES[l.from] && CHAIN_NODES[l.to]));
  ok('every link has a holds sentence and both broken directions', CHAIN_LINKS.every(l => l.holds && l.broken?.up && l.broken?.down));
  ok('every link sign is ±1', CHAIN_LINKS.every(l => l.sign === 1 || l.sign === -1));
  ok('link ids unique', new Set(CHAIN_LINKS.map(l => l.id)).size === CHAIN_LINKS.length);
  ok('every link has a short name and three punch lines', CHAIN_LINKS.every(l => l.short && l.punch?.holds && l.punch?.up && l.punch?.down));
  ok('punch lines are one line (under 110 chars)', CHAIN_LINKS.every(l => [l.punch.holds, l.punch.up, l.punch.down].every(t => t.length <= 110)));
  ok('every node has a floor, unit and teaching text', Object.values(CHAIN_NODES).every(n => n.floor > 0 && ['pct', 'bp', 'pt', 'usd'].includes(n.unit) && n.what));
}

console.log('[nodeDelta — the 20d change in the node\'s own unit]');
{
  const oil = nodeDelta(series(80, 88), CHAIN_NODES.oil);
  ok('pct unit: percent change of price', oil && Math.abs(oil.delta - (88 / (88 - 8 * 20 / 29) - 1) * 100) < 0.5, JSON.stringify(oil));
  const bei = nodeDelta(series(2.20, 2.32), CHAIN_NODES.bei);
  ok('bp unit: ×100 of the raw change', bei && Math.abs(bei.delta - 12 * 20 / 29) < 0.5, String(bei?.delta));
  const vix = nodeDelta(series(15, 21), CHAIN_NODES.vix);
  ok('pt unit: raw change', vix && Math.abs(vix.delta - 6 * 20 / 29) < 0.2, String(vix?.delta));
  ok('carries asOf and the reference date', oil.asOf === '2026-09-10' && oil.refDate && oil.refGapDays >= CHAIN_WINDOW_DAYS);
  ok('too-short series -> null', nodeDelta(series(1, 2, 5), CHAIN_NODES.oil) === null);
  ok('missing -> null', nodeDelta(null, CHAIN_NODES.oil) === null && nodeDelta([], CHAIN_NODES.oil) === null);
  ok('monthly-only series cannot answer 20d -> null', nodeDelta([{ date: '2026-06-01', value: 1 }, { date: '2026-09-01', value: 2 }], CHAIN_NODES.oil) === null);
}

console.log('[evaluateChain — verdicts]');
{
  const v = (delta) => ({ delta, last: 1, asOf: '2026-09-10' });
  const vals = {
    oil: v(8), bei: v(12),             // holding (+,+ with sign +1)
    us10y: v(20), real: v(15),         // holding
    dxy: v(-1.5),                      // real up, dxy down -> real-dxy BROKEN
    gold: v(6),                        // real up, gold up -> real-gold BROKEN; dxy down, gold up -> holding
    audusd: v(2), copper: v(4),        // dxy down, aud up -> holding; copper up, aud up -> holding
    usdcad: v(-2),                     // oil up, usdcad down -> holding
    vix: v(1), usdjpy: v(-3), hy: v(2),// vix quiet -> vix links quiet
    btc: v(9),                         // dxy down, btc up -> holding
  };
  const out = evaluateChain(vals);
  const by = Object.fromEntries(out.map(l => [l.id, l]));
  ok('returns every link in chain order', out.length === CHAIN_LINKS.length && out[0].id === CHAIN_LINKS[0].id);
  ok('oil→bei holding', by['oil-bei'].verdict === 'holding' && by['oil-bei'].read === CHAIN_LINKS[0].holds);
  ok('real→dxy broken, mechanism for the FROM direction (up)', by['real-dxy'].verdict === 'broken' && /risk-premium/.test(by['real-dxy'].read));
  ok('real→gold broken with the credibility sentence', by['real-gold'].verdict === 'broken' && /no counterparty/.test(by['real-gold'].read));
  ok('dxy→gold holding (opposite signs, sign −1)', by['dxy-gold'].verdict === 'holding');
  ok('vix links quiet when VIX is inside its floor', by['vix-usdjpy'].verdict === 'quiet' && by['vix-hy'].verdict === 'quiet' && /moved past its noise floor/.test(by['vix-hy'].read));
  ok('quiet read names the still end', /^Fear gauge \(VIX\) has not moved/.test(evaluateChain({ vix: v(1), hy: v(40) }).find(l => l.id === 'vix-hy').read));
  ok('ends carry formatted text and asOf', by['oil-bei'].a.text === '+8.0%' && by['oil-bei'].b.text === '+12bp' && by['oil-bei'].a.asOf === '2026-09-10');
  ok('floor text is ± the floor', by['oil-bei'].a.floorText === '±3.0%');
  ok('expected direction of the TO end follows the sign', by['oil-bei'].expected === 'up' && by['real-gold'].expected === 'down' && by['dxy-gold'].expected === 'up');
  ok('punch line matches the verdict and direction', by['real-dxy'].punch === CHAIN_LINKS.find(l => l.id === 'real-dxy').punch.up && by['oil-bei'].punch === CHAIN_LINKS[0].punch.holds);
  ok('quiet punch names the still end and its floor', /Fear gauge \(VIX\) inside its floor \(±3\.0\)/.test(by['vix-hy'].punch), by['vix-hy'].punch);

  const partial = evaluateChain({ oil: v(8) });
  ok('missing series -> unmeasured, never a verdict', partial.every(l => l.verdict === 'unmeasured') && partial[0].b.delta === null);

  const downCase = evaluateChain({ ...vals, oil: v(-6), bei: v(9) });
  ok('broken uses the FROM node\'s direction to pick the sentence', downCase[0].verdict === 'broken' && downCase[0].read === CHAIN_LINKS[0].broken.down);

  const gap = evaluateChain({ ...vals, dxy: { delta: -1.5, last: 1, asOf: '2026-09-04' } });
  ok('date gap between the ends is measured', gap.find(l => l.id === 'real-dxy').dateGapDays === 6 && gap.find(l => l.id === 'oil-bei').dateGapDays === 0);
  ok('no asOf -> gap null', evaluateChain({ oil: { delta: 8 }, bei: { delta: 12 } })[0].dateGapDays === null);
  const nqUp = evaluateChain({ ...vals, nq: v(4) });
  ok('real up, Nasdaq up -> broken, the borrowed-time sentence', nqUp.find(l => l.id === 'real-nq').verdict === 'broken' && /borrowed time/.test(nqUp.find(l => l.id === 'real-nq').read));
  ok('real up, Nasdaq down -> holding', evaluateChain({ ...vals, nq: v(-4) }).find(l => l.id === 'real-nq').verdict === 'holding');
  const spxUp = evaluateChain({ ...vals, spx: v(3) });
  ok('real up, SPX up -> broken, the growth-cohort sentence', spxUp.find(l => l.id === 'real-spx').verdict === 'broken' && /growth cohort/.test(spxUp.find(l => l.id === 'real-spx').read));
  ok('real up, SPX down -> holding', evaluateChain({ ...vals, spx: v(-3) }).find(l => l.id === 'real-spx').verdict === 'holding');
  ok('SPX inside its floor -> quiet', evaluateChain({ ...vals, spx: v(1) }).find(l => l.id === 'real-spx').verdict === 'quiet');
  ok('dollar down, yen down (both negative) -> holding', by['dxy-usdjpy'].verdict === 'holding');
  const dxyUpYenStuck = evaluateChain({ ...vals, dxy: v(2) });
  ok('dollar up, yen not following -> broken, the intervention sentence', dxyUpYenStuck.find(l => l.id === 'dxy-usdjpy').verdict === 'broken' && /intervention/.test(dxyUpYenStuck.find(l => l.id === 'dxy-usdjpy').read));
  const dxyDownYenWeak = evaluateChain({ ...vals, usdjpy: v(3) });
  ok('dollar down, yen weak anyway -> broken, the BoJ-story sentence', dxyDownYenWeak.find(l => l.id === 'dxy-usdjpy').verdict === 'broken' && /BoJ-dovishness/.test(dxyDownYenWeak.find(l => l.id === 'dxy-usdjpy').read));
  const curve = evaluateChain({ ...vals, us2y: v(32), us30y: v(10) });
  ok('front end and long end both up -> holding', curve.find(l => l.id === 'us2y-us30y').verdict === 'holding');
  const flat = evaluateChain({ ...vals, us2y: v(32), us30y: v(-12) });
  ok('2y up, 30y down -> broken, the policy-mistake sentence', flat.find(l => l.id === 'us2y-us30y').verdict === 'broken' && /policy mistake/.test(flat.find(l => l.id === 'us2y-us30y').read));
  const steep = evaluateChain({ ...vals, us2y: v(-20), us30y: v(15) });
  ok('2y down, 30y up -> broken, the credibility sentence', steep.find(l => l.id === 'us2y-us30y').verdict === 'broken' && /rates-crisis/.test(steep.find(l => l.id === 'us2y-us30y').read) && /credibility/.test(steep.find(l => l.id === 'us2y-us30y').punch));
  ok('long end inside its floor -> quiet', evaluateChain({ ...vals, us2y: v(32), us30y: v(3) }).find(l => l.id === 'us2y-us30y').verdict === 'quiet');
  const exact = evaluateChain({ ...vals, vix: v(3), hy: v(20) });
  ok('a move exactly at the floor counts as moved', exact.find(l => l.id === 'vix-hy').verdict !== 'quiet');
}

console.log('[summariseChain]');
{
  const v = (delta) => ({ delta, last: 1 });
  const all = evaluateChain({ oil: v(8), bei: v(12), us10y: v(20), real: v(15), dxy: v(-1.5), gold: v(6), audusd: v(2), copper: v(4), usdcad: v(-2), vix: v(1), usdjpy: v(-3), hy: v(2), btc: v(9) });
  const s = summariseChain(all);
  ok('counts add up to the link count', s.holding + s.broken + s.quiet + s.unmeasured === CHAIN_LINKS.length);
  ok('broken ids listed', s.brokenIds.includes('real-dxy') && s.brokenIds.includes('real-gold'));
  ok('headline leads with the broken count and names the links', /^2 of \d+ testable links broken: real yields → dollar, real yields → gold./.test(s.headline), s.headline);
  const none = summariseChain(evaluateChain({}));
  ok('nothing measured -> says so', none.judged === 0 && /Nothing measured/.test(none.headline));
  const quiet = summariseChain(evaluateChain(Object.fromEntries(Object.keys(CHAIN_NODES).map(k => [k, v(0)]))));
  ok('all quiet -> textbook not being tested', quiet.judged === 0 && /not being tested/.test(quiet.headline));
  const clean = summariseChain(evaluateChain({ oil: v(8), bei: v(12) }));
  ok('one holding, nothing broken -> textbook working', clean.holding === 1 && clean.broken === 0 && /holding/.test(clean.headline));
}

console.log('[chainForPrompt]');
{
  const v = (delta) => ({ delta, last: 1 });
  const txt = chainForPrompt(evaluateChain({ oil: v(8), bei: v(12), us10y: v(20), real: v(15), dxy: v(-1.5), vix: v(1), hy: v(2) }));
  ok('one line per measured link, unmeasured omitted', txt.split('\n').length === 5, txt);
  ok('broken lines carry the mechanism', /BROKEN \(.*\) — .*risk-premium/.test(txt));
  const gapTxt = chainForPrompt(evaluateChain({ real: { delta: 15, asOf: '2026-09-10' }, dxy: { delta: -1.5, asOf: '2026-09-04' } }));
  ok('a wide date gap between the ends is stated in the prompt line', /ends printed 6 days apart: 2026-09-10 vs 2026-09-04/.test(gapTxt), gapTxt);
  ok('quiet lines are labelled and carry both ends', /QUIET \(Fear gauge \(VIX\) \+1\.0 → Credit spreads \(HY\) \+2bp\)/.test(txt));
  ok('empty chain -> empty string', chainForPrompt(evaluateChain({})) === '');
}


// ── the seven chips added 2026-10-23 ──
{
  const v = delta => ({ delta, last: 1 }), byId = (links, id) => links.find(l => l.id === id);
  // the three pairs that do not move together often enough to judge (owner 2026-12-24): drawn, never counted, never offered to a writer as held or broken
  {
    const ls = evaluateChain({ vix: v(8), usdjpy: v(-4), funding: v(12), dxy: v(-2), hy: v(40) }), bg = ['vix-usdjpy', 'funding-dxy', 'funding-vix'].map(id => byId(ls, id));
    ok('background links are never held or broken, however far both ends moved', bg.every(l => l.verdict === 'quiet' && l.background && /never counted/.test(l.read) && leanOf(l) === null));
    const n = summariseChain(ls), txt = chainForPrompt(ls);
    ok('they are out of the counts and the headline, and the prompt says not judged', n.judged === ls.filter(l => !l.background && ['holding', 'broken'].includes(l.verdict)).length && n.holding === 2 && n.broken === 0 && (txt.match(/BACKGROUND, NOT JUDGED/g) ?? []).length === 3, JSON.stringify(n));
    ok('no other link is background', CHAIN_LINKS.filter(l => l.background).length === 3);
    const r = evaluateChain({ us2y: v(20), dxy: v(1.2), tp10: v(-12), us10y: v(15) });
    ok('Fed path to the dollar holds when both rise; a falling term premium with a rising 10-year is the broken case and says so', byId(r, 'us2y-dxy').verdict === 'holding' && byId(r, 'tp10-us10y').verdict === 'broken' && /expected Fed path/.test(byId(r, 'tp10-us10y').read));
  }
  ok('32 chips and 35 links, every link joins two known chips', Object.keys(CHAIN_NODES).length === 32 && CHAIN_LINKS.length === 35 && CHAIN_LINKS.every(l => CHAIN_NODES[l.from] && CHAIN_NODES[l.to]));
  ok('every new chip has a plain-language label, a unit, a floor and an explanation', ['smh', 'xle', 'xlre', 'move', 'ccc', 'emdollar', 'emoas'].every(k => CHAIN_NODES[k] && CHAIN_NODES[k].label.length > 5 && ['pct', 'bp', 'pt'].includes(CHAIN_NODES[k].unit) && CHAIN_NODES[k].floor > 0 && CHAIN_NODES[k].what.length > 40));
  const up = evaluateChain({ smh: v(-9.9), nq: v(-2.2), oil: v(4.4), xle: v(8.7), us10y: v(-17), xlre: v(3.4), hy: v(21), ccc: v(148), dxy: v(0.9), emdollar: v(1.1) });
  ok('chips and the Nasdaq falling together is HOLDING, as the chain should show on a chip-led day', byId(up, 'smh-nq').verdict === 'holding');
  ok('oil up and energy stocks up is holding; yields down and property stocks up is holding (opposite signs)', byId(up, 'oil-xle').verdict === 'holding' && byId(up, 'us10y-xlre').verdict === 'holding');
  ok('junk and CCC spreads widening together is holding; CCC wider with the Nasdaq lower is holding; the dollar and EM currencies agree', byId(up, 'hy-ccc').verdict === 'holding' && byId(up, 'ccc-nq').verdict === 'holding' && byId(up, 'dxy-emdollar').verdict === 'holding');
  const br = evaluateChain({ smh: v(-9.9), nq: v(3), oil: v(5), xle: v(-6), move: v(15), vix: v(-4) });
  ok('chips down while the Nasdaq rises is BROKEN, with a reason that names the cause', byId(br, 'smh-nq').verdict === 'broken' && /other than the chip leaders/.test(byId(br, 'smh-nq').read));
  ok('oil up but energy stocks down is broken; bond fear up but VIX down is broken', byId(br, 'oil-xle').verdict === 'broken' && byId(br, 'move-vix').verdict === 'broken');
  ok('a small CCC move is quiet (floor 40bp), a 50bp one is judged', byId(evaluateChain({ hy: v(20), ccc: v(30) }), 'hy-ccc').verdict === 'quiet' && byId(evaluateChain({ hy: v(20), ccc: v(50) }), 'hy-ccc').verdict === 'holding');
  ok('the CCC to Nasdaq link carries the same honesty as the junk one: credit does not lead (evidence id, and the words)', byId(CHAIN_LINKS.map(l => ({ id: l.id, evidence: l.evidence ?? [] })), 'ccc-nq').evidence.includes('credit-leads-equities') && /does not lead the Nasdaq/.test(CHAIN_LINKS.find(l => l.id === 'ccc-nq').holds));
  ok('no link states a forecast (will rise, will fall, predicts)', CHAIN_LINKS.slice(24).every(l => !/\bwill (rise|fall|go|move)|predict|forecast/i.test([l.textbook, l.holds, l.broken.up, l.broken.down, l.punch?.holds, l.punch?.up, l.punch?.down].join(' '))));
}

console.log('[windows - 1 / 5 / 20 day reads]');
{
  const v = (delta) => ({ delta, last: 1, asOf: '2026-09-10' });
  ok('CHAIN_WINDOWS is 1, 5, 20', JSON.stringify(CHAIN_WINDOWS) === '[1,5,20]');
  const oilN = CHAIN_NODES.oil, beiN = CHAIN_NODES.bei;
  ok('scaledFloor: 20 unchanged', scaledFloor(beiN, 20) === beiN.floor);
  ok('scaledFloor: sqrt(days/20)', Math.abs(scaledFloor(beiN, 5) - beiN.floor * 0.5) < 1e-9 && Math.abs(scaledFloor(beiN, 1) - beiN.floor * Math.sqrt(0.05)) < 1e-9);
  const vals = { oil: v(1.2), bei: v(1.5) };
  const w20 = evaluateChain(vals), w1 = evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, 1), w5 = evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, 5);
  const id = 'oil-bei';
  ok('20d default is the same as passing 20', JSON.stringify(w20) === JSON.stringify(evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, 20).map(l => l)));
  ok('a small move is quiet at 20d (inside the full floor)', w20.find(l => l.id === id).verdict === 'quiet');
  ok('the same move is judged at 1d (scaled floor) and holds', w1.find(l => l.id === id).verdict === 'holding');
  ok('5d floor sits between', w5.find(l => l.id === id).a.floorText !== w20.find(l => l.id === id).a.floorText);
  const l1 = w1.find(l => l.id === id);
  ok('1d floor text never prints as ±0', !/±0(bp|%)?$/.test(l1.b.floorText) && l1.b.floorText !== '±0bp', l1.b.floorText);
  ok('links and ends carry their window', l1.window === 1 && l1.a.window === 1 && w20[0].window === 20);
  ok('non-20 holding read has no 20-day statistic as its own and no punch', !/\d+% of 20-day|tested here/i.test(l1.read) && l1.punch === '' && /20-day windows/.test(l1.read) && l1.evidence.length === 0);
  const wb = evaluateChain({ real: v(10), dxy: v(-1) }, CHAIN_LINKS, CHAIN_NODES, 5).find(l => l.id === 'real-dxy');
  ok('non-20 broken read is the generic one, not the mechanism text', wb.verdict === 'broken' && !/risk-premium/.test(wb.read) && /5 sessions/.test(wb.read) && wb.punch === '');
  ok('20d broken read still carries the mechanism', /risk-premium/.test(evaluateChain({ real: v(15), dxy: v(-1.5) }).find(l => l.id === 'real-dxy').read));
  ok('quiet text names the window', /over 1 day/.test(evaluateChain({ oil: v(0), bei: v(0) }, CHAIN_LINKS, CHAIN_NODES, 1).find(l => l.id === id).read));
  ok('summary headline names the window', /over 5 sessions/.test(summariseChain(evaluateChain({}, CHAIN_LINKS, CHAIN_NODES, 5).map(l => ({ ...l, verdict: 'quiet' })), 5).headline));
  ok('nodeDelta honours the window', nodeDelta(series(80, 88), CHAIN_NODES.oil, 1).delta < nodeDelta(series(80, 88), CHAIN_NODES.oil, 5).delta);
}

console.log('[live window - last completed close -> now]');
{
  const lv = (delta, basis = 'live', extra = {}) => ({ delta, last: 1, asOf: '2026-11-02T10:00:00Z', basis, ...extra });
  const pr = delta => ({ delta, last: 1, asOf: '2026-10-30', basis: 'last-print' });
  const L = (vals) => evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, 'live');
  const byId = (ls, id) => ls.find(l => l.id === id);
  ok('CHAIN_WINDOW_KEYS lists live first', JSON.stringify(CHAIN_WINDOW_KEYS) === '["live",1,5,20]');
  ok('live takes the 1-day floor', Math.abs(scaledFloor(CHAIN_NODES.bei, 'live') - scaledFloor(CHAIN_NODES.bei, 1)) < 1e-12);
  // both ends live: judged like any other window, with the generic read and no 20-day statistic
  const hold = byId(L({ real: lv(-6, 'implied'), gold: lv(1.2) }), 'real-gold');
  ok('two live ends are judged: real yields down, gold up holds', hold.verdict === 'holding' && hold.window === 'live');
  ok('the live read names the window and quotes no 20-day statistic', /since the last close/.test(hold.read) && /no live test/.test(hold.read) && !/\d+% of 20-day/.test(hold.read) && hold.punch === '' && hold.evidence.length === 0, hold.read);
  const brk = byId(L({ real: lv(-6, 'implied'), gold: lv(-1.2) }), 'real-gold');
  ok('two live ends the wrong way round are broken', brk.verdict === 'broken' && /since the last close/.test(brk.read));
  // a live real yield built from the 10Y with breakevens held flat is an assumption: nominal -> real holds by construction,
  // and real -> anything is really 10Y -> anything, so none of those links is judged live (review 2026-11-27)
  const asm = L({ us10y: lv(5, 'implied'), real: lv(5, 'implied, breakevens assumed flat'), gold: lv(1.2), nq: lv(1) });
  ok('live: nominal -> real on an assumed real yield is ASSUMED, not holding', byId(asm, 'us10y-real').verdict === 'assumed' && /by construction/.test(byId(asm, 'us10y-real').read));
  ok('live: real -> gold on an assumed real yield IS judged, marked approximate (owner 2026-11-28: only nominal -> real holds by construction)', ['holding', 'broken'].includes(byId(asm, 'real-gold').verdict) && byId(asm, 'real-gold').approx === true && /Approximate/.test(byId(asm, 'real-gold').read) && byId(asm, 'us10y-real').approx === false);
  const asmSum = summariseChain(asm, 'live');
  ok('live: only nominal -> real is counted apart; the approximate verdicts are counted and named in the headline', asmSum.assumed === 1 && asmSum.approx >= 2 && /holds by construction/.test(asmSum.headline) && /approximate/.test(asmSum.headline), asmSum.headline);
  ok('the same values at 1D are judged (the rule is live-only)', byId(evaluateChain({ us10y: lv(10, 'implied'), real: lv(10, 'implied, breakevens assumed flat') }, CHAIN_LINKS, CHAIN_NODES, 1), 'us10y-real').verdict === 'holding');
  // the 3bp floor on implied bp nodes only
  const small = byId(L({ real: lv(2, 'implied'), gold: lv(-1.2) }), 'real-gold');
  ok('an implied 2bp move is under the 3bp floor, so quiet', small.verdict === 'quiet' && /^±3(\.0)?bp$/.test(small.a.floorText), small.a.floorText);
  ok('the same 2bp with no implied tag uses the scaled floor (1.8bp), so it counts', byId(L({ real: lv(2, 'live'), gold: lv(-1.2) }), 'real-gold').a.moved === true);
  ok('an implied 4bp move clears the 3bp floor', byId(L({ real: lv(-4, 'implied'), gold: lv(1.2) }), 'real-gold').verdict === 'holding');
  ok('a market chip (pct) never gets the 3bp floor', !/bp$/.test(byId(L({ real: lv(-6, 'implied'), gold: lv(0.3) }), 'real-gold').b.floorText));
  // mixed basis: an end at its last print means NOT JUDGED, whatever it did
  const mixed = byId(L({ oil: lv(1.5), bei: pr(9) }), 'oil-bei');
  ok('a last-print end makes the link notlive, not holding/broken/quiet', mixed.verdict === 'notlive' && /no live price/.test(mixed.read) && /last print, not live/.test(mixed.punch), mixed.read);
  ok('even a big last-print move is not judged', byId(L({ oil: lv(5), bei: pr(-40) }), 'oil-bei').verdict === 'notlive');
  ok('missing data still reads unmeasured, not notlive', byId(L({ oil: lv(1.5) }), 'oil-bei').verdict === 'unmeasured');
  ok('the same last-print values ARE judged at 1d (the rule is a live-window rule only)', byId(evaluateChain({ oil: pr(5), bei: pr(9) }, CHAIN_LINKS, CHAIN_NODES, 1), 'oil-bei').verdict === 'holding');
  const ends = L({ oil: lv(1.5), bei: pr(9) }).find(l => l.id === 'oil-bei');
  ok('ends carry basis and closed', ends.a.basis === 'live' && ends.b.basis === 'last-print' && ends.a.closed === false);
  ok('closed flag passes through', L({ gold: lv(0, 'live', { closed: true }), real: lv(-6, 'implied') }).find(l => l.id === 'real-gold').b.closed === true);
  // summary and prompt
  const ls = L({ real: lv(-6, 'implied'), gold: lv(1.2), oil: lv(1.5), bei: pr(9) });
  const sm = summariseChain(ls, 'live');
  ok('summary counts notlive and says so in the headline', sm.notlive >= 1 && /not judged/.test(sm.headline) && /holding/.test(sm.headline), sm.headline);
  const sq = summariseChain(L({ oil: lv(0), bei: lv(0) }), 'live');
  ok('quiet headline reads since the last close', /since the last close/.test(sq.headline), sq.headline);
  const pt = chainForPrompt(ls, 'live');
  ok('prompt tags implied and last-print ends and lists NOT JUDGED', /\(implied, approximate\)/.test(pt) && /NOT JUDGED/.test(pt) && /last print, NOT live/.test(pt), pt);
  ok('a last-print tag does not change a 20-day verdict (the rule is live-only)', byId(evaluateChain({ oil: pr(5), bei: pr(9) }), 'oil-bei').verdict === 'holding');
  ok('no summary at 20d gains a notlive sentence', !/not judged/.test(summariseChain(evaluateChain({ oil: { delta: 5 }, bei: { delta: 9 } }), 20).headline));
}

console.log('[graded colour - presentation helpers]');
{
  const v = delta => ({ delta, last: 1, asOf: '2026-09-10' });
  const L = (vals, w = 20) => evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, w);
  const byId = (ls, id) => ls.find(l => l.id === id);
  const l = byId(L({ oil: v(1.2), bei: v(1.5) }), 'oil-bei');
  ok('every end carries its numeric floor, equal to the floor the verdict used', l.a.floor === CHAIN_NODES.oil.floor && l.b.floor === CHAIN_NODES.bei.floor);
  ok('the numeric floor is the scaled one at 1d', Math.abs(byId(L({ oil: v(1.2), bei: v(1.5) }, 1), 'oil-bei').a.floor - scaledFloor(CHAIN_NODES.oil, 1)) < 1e-12);
  ok('an unmeasured end has no floor and no tint', tintStrength(byId(L({}), 'oil-bei').a) === null);
  ok('tint: a tiny move shows at the 0.18 minimum', tintStrength({ delta: 0.01, floor: 3 }) === 0.18);
  ok('tint: half the floor is 0.5, and it caps at 1 past the floor', tintStrength({ delta: -1.5, floor: 3 }) === 0.5 && tintStrength({ delta: 9, floor: 3 }) === 1);
  ok('tint: exactly zero stays neutral', tintStrength({ delta: 0, floor: 3 }) === null);
  // leaning: quiet links only, both ends at >= 25% of their floors
  const qw = byId(L({ oil: v(1.2), bei: v(1.5) }), 'oil-bei');   // both under the 20d floors (3.0% / 5bp) but over a quarter of each
  ok('a quiet link with both ends a quarter-floor or more, same way as the textbook, leans with', qw.verdict === 'quiet' && leanOf(qw) === 'with');
  const qa = byId(L({ oil: v(1.2), bei: v(-1.5) }), 'oil-bei');
  ok('the same sizes the wrong way round lean against', qa.verdict === 'quiet' && leanOf(qa) === 'against');
  ok('an end under a quarter of its floor does not lean', leanOf(byId(L({ oil: v(0.3), bei: v(1.5) }), 'oil-bei')) === null);
  ok('a judged link never leans (verdicts untouched)', leanOf(byId(L({ oil: v(5), bei: v(8) }), 'oil-bei')) === null && byId(L({ oil: v(5), bei: v(8) }), 'oil-bei').verdict === 'holding');
  const nlv = evaluateChain({ oil: { delta: 1.2, basis: 'live' }, bei: { delta: 9, basis: 'last-print' } }, CHAIN_LINKS, CHAIN_NODES, 'live').find(x => x.id === 'oil-bei');
  ok('a not-live link never leans', nlv.verdict === 'notlive' && leanOf(nlv) === null);
  ok('leanOf is a pure read: the verdict and counts are what evaluateChain says', summariseChain(L({ oil: v(1.2), bei: v(1.5) })).holding === 0);
}

console.log('[live window while the FX week is shut: the final session]');
{
  const v = delta => ({ delta, last: 1, asOf: '2026-11-13', basis: 'live' }), head = () => summariseChain(evaluateChain({ oil: v(0.1), bei: v(0.1) }, undefined, undefined, 'live'), 'live').headline;
  ok('default wording is unchanged (today.html never sets the flag)', !isLiveFrozen() && /since the last close/.test(head()) && /tested live\./.test(head()));
  setLiveFrozen(true);
  ok('frozen, the Live window is called the last session, not since the last close', /over the last session/.test(head()) && /in the last session\./.test(head()) && !/since the last close/.test(head()));
  setLiveFrozen(false);
  ok('and it goes back by itself', /since the last close/.test(head()));
}

console.log('[a link judges both ends over a common end date]');
{
  // weekday series: HY (FRED) ends Tue 24 Nov, the Nasdaq (OANDA) ends Thu 26 Nov (Thanksgiving)
  const days = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'];
  const hy = days.slice(0, 7).map((date, i) => ({ date, value: 3.00 + (i === 6 ? 0.30 : 0) }));      // +30bp on 24 Nov
  const nq = days.map((date, i) => ({ date, value: i === 6 ? 99 : i === 7 ? 103 : i === 8 ? 104 : 100 }));   // -1% on 24 Nov, up after
  const vals = { hy: nodeDelta(hy, CHAIN_NODES.hy, 1), nq: nodeDelta(nq, CHAIN_NODES.nq, 1) };
  ok('each chip keeps its own last session', vals.hy.asOf === '2026-11-24' && vals.nq.asOf === '2026-11-26');
  ok('the series rides along but never lands in JSON', Array.isArray(vals.nq.pts) && !('pts' in JSON.parse(JSON.stringify(vals.nq))));
  const l = evaluateChain(vals, CHAIN_LINKS, CHAIN_NODES, 1).find(x => x.id === 'hy-nq');
  ok('the link re-measures the later end to the earlier end date', l.alignedTo === '2026-11-24' && l.b.asOf === '2026-11-24' && Math.abs(l.b.delta - -1) < 1e-9, JSON.stringify(l.b));
  ok('so HY wider with the Nasdaq lower on the same day holds (not the Thanksgiving artefact)', l.verdict === 'holding' && l.dateGapDays === 0);
  ok('the chip end (a0/b0) is still the node\'s own last move', l.b0.asOf === '2026-11-26' && l.b0.delta > 0);
  ok('the prompt says what date both ends were measured to', /both ends measured to 2026-11-24/.test(chainForPrompt([l], 1)));
  const same = evaluateChain({ hy: nodeDelta(hy, CHAIN_NODES.hy, 1), nq: nodeDelta(nq.slice(0, 7), CHAIN_NODES.nq, 1) }, CHAIN_LINKS, CHAIN_NODES, 1).find(x => x.id === 'hy-nq');
  ok('ends already on one date are left alone', same.alignedTo === null && same.verdict === 'holding');
  const bare = evaluateChain({ real: { delta: 15, asOf: '2026-09-10' }, dxy: { delta: -1.5, asOf: '2026-09-04' } }).find(x => x.id === 'real-dxy');
  ok('hand-built values with no series keep the old judged-with-a-gap-note behaviour', bare.alignedTo === null && bare.dateGapDays === 6);
}

console.log('[a link judges both ends from a common start date]');
{
  // 25 Dec 2026: 20 dollar prints began 19 Nov and 20 gold prints 20 Nov (the dollar has no print on the holiday), so gold's +3.4% was a different window; from 19 Nov it is +0.9%
  const all = []; for (let t = Date.parse('2026-11-16'); all.length < 25; t += 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) all.push(d.toISOString().slice(0, 10)); }
  const last = all.length - 1, start = last - 21;   // gold prints every day; the dollar misses one inside the window, so its 20 prints reach one day further back
  const gold = all.map((date, i) => ({ date, value: i <= start ? 102.5 : i === start + 1 ? 100 : i === last ? 103.4 : 101 }));
  const dxy = all.filter((_, i) => i !== start + 6).map(date => ({ date, value: date <= all[start] ? 100 : 101.9 }));
  const vals = { dxy: nodeDelta(dxy, CHAIN_NODES.dxy, 20), gold: nodeDelta(gold, CHAIN_NODES.gold, 20) };
  ok('the two windows end together and start apart', vals.dxy.asOf === vals.gold.asOf && vals.dxy.refDate === all[start] && vals.gold.refDate === all[start + 1] && vals.gold.delta > 3);
  const l = evaluateChain(vals).find(x => x.a.key === 'dxy' && x.b.key === 'gold');
  ok('gold is re-measured from the dollar\'s start: under its floor, so quiet and not broken', l.verdict === 'quiet' && Math.abs(l.b.delta - (103.4 / 102.5 - 1) * 100) < 1e-9, `${l.verdict} ${l.b.delta}`);
  ok('a move exactly on its floor counts', evaluateChain({ bei: { delta: CHAIN_NODES.bei.floor - 1e-13 } }).flatMap(x => [x.a, x.b]).find(e => e?.key === 'bei').moved);
}

console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
