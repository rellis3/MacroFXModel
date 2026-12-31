// js/terminal/marketsPlain.js: THE MARKETS IN PLAIN WORDS, at the top of World (what each kind of market did at the last close and how that fits together) and of Assets
// (what is moving today). Owner, 2026-12-30: "to the point analysis instead of proof and reason ... teaching me how to trade macro and how systems work together or against
// each other" (plans/OWNER_DECISIONS.md, the plain-words rule).
// Every figure is one the panels below print: World's from /api/world-monitor (the last finished close), Assets' from /api/market-live (since 00:00 London). A figure that is
// missing, late or from another day leaves its words out. How the markets sat together, never a forecast. Pure: no DOM, no fetch. Tested in marketsPlain.test.mjs.
import { esc, COUNTRIES } from './worldStoryCore.js';
import { instLabel } from './commandCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const dir = (v, min) => (fin(v) && Math.abs(v) >= min ? Math.sign(v) : 0), sg = v => `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(1)}%`;
/** Under these a move is called little changed: shares, the dollar, gold and oil in %, the 10-year yield in basis points. */
export const MIN = { shares: 0.3, sharesFit: 0.5, dollar: 0.15, gold: 0.3, oil: 1, yield: 3 };

/** m = /api/world-monitor. -> { day, rows: [{ k, text }] } or null. Only rows from the S&P 500's own close date are set side by side. */
export function worldSay(m) {
  const R = new Map((m?.sections ?? []).flatMap(s => s.rows ?? []).filter(r => r.ok && !r.stale && fin(r.d1)).map(r => [r.id, r])), sp = R.get('SPX500'); if (!sp?.asOf) return null;
  const at = id => (R.get(id)?.asOf === sp.asOf ? R.get(id) : null), v = id => at(id)?.d1 ?? null, day = new Date(`${sp.asOf}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), out = [];
  const st = COUNTRIES.map(([id, n]) => ({ n, d: v(id) })).filter(x => fin(x.d)), pick = s => st.filter(x => dir(x.d, MIN.shares) === s).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), up = pick(1), dn = pick(-1), fl = pick(0), w = xs => list(xs.map(x => `${x.n} (${sg(x.d)})`));
  out.push({ k: 'Shares', text: !up.length && !dn.length ? 'Share markets were little changed everywhere on this list.' : `${[dn.length ? `shares fell in ${w(dn)}` : '', up.length ? `${dn.length ? 'they rose' : 'shares rose'} in ${w(up)}` : ''].filter(Boolean).map((s, i) => (i ? s : cap(s))).join('; ')}.${fl.length ? ` Little changed in ${list(fl.map(x => x.n))}.` : ''}` });
  const say = (n, d, min) => (fin(d) ? (dir(d, min) ? `${n} ${d > 0 ? 'rose' : 'fell'} ${Math.abs(d).toFixed(1)}%` : `${n} was little changed`) : ''), dx = v('DXY'), g = v('GOLD'), o = v('BRENT'), y = v('USD10y'), yr = at('USD10y');
  const money = [say('the dollar', dx, MIN.dollar), say('gold', g, MIN.gold), say('Brent oil', o, MIN.oil)].filter(Boolean);
  if (money.length || yr) out.push({ k: 'Money', text: `${money.length ? `${cap(list(money))}.` : ''}${yr ? ` The US 10-year yield ${dir(y, MIN.yield) ? `${y > 0 ? 'rose' : 'fell'} to` : 'was little changed at'} ${yr.level.toFixed(2)}%.` : ''}`.trim() });
  const s = dir(sp.d1, MIN.sharesFit), Y = dir(y, MIN.yield), D = dir(dx, MIN.dollar), G = dir(g, MIN.gold), fit = [];
  if (s && fin(y)) fit.push(s < 0 ? (Y > 0 ? 'US shares fell while yields rose. Higher yields make borrowing dearer, which usually weighs on shares.' : Y < 0 ? 'US shares and yields fell together. That is what a nervous day usually looks like: money moves into government bonds, which pushes their yields down.' : 'US shares fell while yields hardly moved, so interest rates do not explain the fall.')
    : (Y > 0 ? 'US shares and yields rose together. That is what a confident day usually looks like: people expect growth and hold fewer bonds.' : Y < 0 ? 'US shares rose while yields fell. Lower yields make borrowing cheaper, which usually helps shares.' : 'US shares rose while yields hardly moved, so interest rates do not explain the rise.'));
  if (D && G) fit.push(D === -G ? `The dollar ${D > 0 ? 'rose and gold fell' : 'fell and gold rose'}, as they usually do: gold is priced in dollars.` : `The dollar and gold both ${D > 0 ? 'rose' : 'fell'}. They usually move in opposite directions, so something else was moving gold.`);
  if (fit.length) out.push({ k: 'How it fits', text: fit.join(' ') });
  return { day, asOf: sp.asOf, rows: out };
}

/** L = /api/market-live .markets: what has moved most of its own normal day since 00:00 London, and what has already had a normal day's range. */
export function assetsSay(L) {
  const all = Object.entries(L ?? {}).filter(([, m]) => fin(m?.nowU) && fin(m.chgPct)).map(([id, m]) => ({ id, n: instLabel(id), ...m })); if (all.length < 5) return null;
  const by = [...all].sort((a, b) => Math.abs(b.nowU) - Math.abs(a.nowU)), big = by.filter(m => Math.abs(m.nowU) >= 1), quiet = all.filter(m => Math.abs(m.nowU) < 0.5).length, one = m => `${m.n} (${sg(m.chgPct)})`, out = [];
  out.push({ k: 'Moving most', text: big.length ? `${cap(list(big.slice(0, 4).map(one)))}${big.length > 4 ? `, and ${big.length - 4} more,` : ''} ${big.length > 1 ? 'have' : 'has'} moved further from today's open than on a normal day.` : `Nothing has moved further than on a normal day yet. The furthest is ${one(by[0])}.` });
  out.push({ k: 'The rest', text: quiet > all.length / 2 ? `Most markets are quiet: ${quiet} of ${all.length} have made less than half a normal day's move.` : `It is a busy day: only ${quiet} of ${all.length} markets have made less than half a normal day's move.` });
  const full = all.filter(m => fin(m.rangeUsed) && m.rangeUsed >= 1).sort((a, b) => b.rangeUsed - a.rangeUsed);
  if (full.length) out.push({ k: 'Range', text: `${cap(list(full.slice(0, 4).map(m => m.n)))}${full.length > 4 ? ` and ${full.length - 4} more` : ''} ${full.length > 1 ? 'have' : 'has'} already covered a normal day's range. That counts the whole swing from low to high, not just where price is now.` });
  return { rows: out };
}
/** The card, in Today's own look. */
export const sayHtml = (x, title) => (x?.rows?.length ? `<div class="card fxm wst tdy"><div class="fxm-h"><span class="lbl">${esc(title)}</span></div>${x.rows.map(r => `<div class="wst-r tdy-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${esc(r.text)}</span></div>`).join('')}</div>` : '');
/** What the same markets have done since that close, so a page about Wednesday does not hide a Thursday that went the other way (2026-12-31). L = /api/market-live .markets, null while shut. */
export function sinceClose(L) {
  const f = [['SPX500', 'US shares', MIN.shares, 1], ['GOLD', 'gold', MIN.gold], ['BRENT', 'Brent oil', MIN.oil], ['COPPER', 'copper', 1]].filter(([k]) => fin(L?.[k]?.chgPct)); if (!f.length) return null;
  const mv = f.filter(([k, , min]) => dir(L[k].chgPct, min)).map(([k, n, , many]) => `${n} ${many ? 'are' : 'is'} ${L[k].chgPct > 0 ? 'up' : 'down'} ${Math.abs(L[k].chgPct).toFixed(1)}%`); return { k: 'Today so far', text: mv.length ? `${cap(list(mv))}.` : 'Little has moved since midnight.' };
}
export const worldHtml = (m, L = null) => { const x = worldSay(m), t = x && sinceClose(L); if (t) x.rows.push(t); return sayHtml(x, `The markets in short: ${x?.day}'s close`); };
/** story = the News tab's rows (tabsPlain.js newsSay): the reason behind the big movers, in its short form. */
export const assetsHtml = (L, story = null) => { const x = assetsSay(L), t = (story ?? []).filter(r => r.short); if (x && t.length) x.rows.splice(1, 0, { k: 'Why', text: t.map(r => r.short).join(' ') }); return sayHtml(x, 'Today in short'); };
