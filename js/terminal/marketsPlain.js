// js/terminal/marketsPlain.js: THE MARKETS IN PLAIN WORDS, at the top of World (what each kind of market did at the last close and how that fits together) and of Assets
// (what is moving today). Owner, 2026-12-30: "to the point analysis instead of proof and reason ... teaching me how to trade macro and how systems work together or against
// each other" (plans/OWNER_DECISIONS.md, the plain-words rule).
// Every figure is one the panels below print: World's from /api/world-monitor (the last finished close), Assets' from /api/market-live (since 00:00 London). A figure that is
// missing, late or from another day leaves its words out. How the markets sat together, never a forecast. Pure: no DOM, no fetch. Tested in marketsPlain.test.mjs.
import { esc, NAME, COUNTRIES, bondsToday } from './worldStoryCore.js';
import { instLabel } from './commandCore.js';
import { tilesHtml } from './marketTiles.js';
import { closedMarkets, tokyoShut } from '../marketCalendars.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const dir = (v, min) => (fin(v) && Math.abs(v) >= min ? Math.sign(v) : 0), sg = v => `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(1)}%`;
/** Under these a move is called little changed: shares, the dollar, gold and oil in %, the 10-year yield in basis points. */
export const MIN = { shares: 0.3, sharesFit: 0.5, dollar: 0.15, gold: 0.3, oil: 1, yield: 3 };

const SH = /\b(s&p|wall street|nasdaq|dow jones|us stocks|us equit\w+|stock futures|us shares|stocks|equities)\b/i, SH_UP = /\b(rise|rises|gain|gains|rall\w+|climb\w*|jump\w*|record high|higher|rebound\w*)\b/i, SH_DN = /\b(fall|falls|drop|drops|slip|slips|slide\w*|lower|sel{2}-?off|decline\w*|losing|weakness|retreat\w*|sink\w*|pull(?:s|ed)? back|pullback)\b/i;
const TECH = 0.25, TECH_RX = /\b([Tt]ech|[Tt]echnology|Nvidia|[Cc]hips?|[Cc]hipmakers?|[Ss]emiconductors?|AI)\b/;
/** Today's words after "US shares are down 0.5% today", the same on Today and World: { why, more }. L = /api/market-live .markets, ut = bondsToday(bonds, 'USD'). */
export function sharesSay(news, L, now, ut = null) {
  const sp = L?.SPX500?.chgPct, nq = L?.NQ?.chgPct, s = Math.sign(sp); if (!fin(sp) || Math.abs(sp) < 0.2) return { why: '', more: '' };
  const y = sharesWhy(news, s, now, 18, { sp, nq }), oth = ['NQ', 'US30', 'US2000'].map(k => L?.[k]?.chgPct), broad = oth.every(v => fin(v) && v * s >= 0.2) && s * (nq - sp) < TECH;
  const yl = ut?.side && ut.side === -s ? ` US ${ut.tenor === 10 ? 'ten' : 'two'}-year yields are ${ut.side > 0 ? 'up' : 'down'} about ${(Math.abs(ut.bp) / 100).toFixed(2)} points, which makes borrowing ${ut.side > 0 ? 'dearer and usually weighs on shares' : 'cheaper and usually helps shares'}.` : '';
  return { why: `${broad ? `, and the ${s < 0 ? 'fall' : 'rise'} has been broad: technology is ${s < 0 ? 'falling' : 'rising'} about as much as the rest` : ''}${y ? `; the headlines point to ${y}` : ''}`, more: yl };
}
/** What the headlines give as the reason US shares went that way, in words that follow "the headlines point to", or ''. Only headlines that name shares and that direction count. */
export function sharesWhy(news, dir, now, hours = 36, { sp, nq } = {}) {
  const H = (news ?? []).filter(h => fin(h?.ms) && h.title && h.ms <= now + 6e4 && now - h.ms < hours * 36e5 && SH.test(h.title) && (dir < 0 ? SH_DN.test(h.title) && !/\b(record high|rally|rallies)\b/i.test(h.title) : SH_UP.test(h.title) && !/\bsel{2}-?off\b/i.test(h.title)));
  const any = rx => H.some(h => rx.test(h.title)), out = [];
  // technology is named only when its own index moved clearly more than the S&P (31 Dec 2026: "weak technology shares" stood over a day on which they fell least)
  if ((!fin(sp) || !fin(nq) || dir * (nq - sp) >= TECH) && any(TECH_RX)) out.push(`${dir < 0 ? 'weak' : 'strong'} technology shares`);
  if (any(/\bfed minutes\b/i)) out.push(any(/fed minutes.*(inflation|hike|hawkish)/i) ? 'Fed minutes that showed it still worries about inflation' : 'the Fed minutes'); else if (any(/\b(fed|rate hikes?|rate cuts?|yields?)\b/i)) out.push('US interest rates');
  if (any(/\btariffs?\b/i)) out.push('tariffs'); if (any(/\b(iran|houthis?|war|missiles?)\b/i)) out.push('the fighting in the Middle East');
  return list(out.slice(0, 2));
}
/** m = /api/world-monitor. -> { day, rows: [{ k, text }] } or null. Only rows from the S&P 500's own close date are set side by side. */
export function worldSay(m, { news = null, now = Date.now(), em = null, story = null } = {}) {
  const R = new Map((m?.sections ?? []).flatMap(s => s.rows ?? []).filter(r => r.ok && !r.stale && fin(r.d1)).map(r => [r.id, r])), sp = R.get('SPX500'); if (!sp?.asOf) return null;
  const at = id => (R.get(id)?.asOf === sp.asOf ? R.get(id) : null), v = id => at(id)?.d1 ?? null, day = new Date(`${sp.asOf}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), out = [];
  const st = COUNTRIES.map(([id, n]) => ({ n, d: v(id) })).filter(x => fin(x.d)), pick = s => st.filter(x => dir(x.d, MIN.shares) === s).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)), up = pick(1), dn = pick(-1), fl = pick(0), w = xs => list(xs.map(x => `${x.n} (${sg(x.d)})`));
  out.push({ k: 'Shares', text: !up.length && !dn.length ? 'Share markets were little changed everywhere on this list.' : `${[dn.length ? `shares fell in ${w(dn)}` : '', up.length ? `${dn.length ? 'they rose' : 'shares rose'} in ${w(up)}` : ''].filter(Boolean).map((s, i) => (i ? s : cap(s))).join('; ')}.${fl.length ? ` Little changed in ${list(fl.map(x => x.n))}.` : ''}` });
  const say = (n, d, min) => (fin(d) ? (dir(d, min) ? `${n} ${d > 0 ? 'rose' : 'fell'} ${Math.abs(d).toFixed(1)}%` : `${n} was little changed`) : ''), dx = v('DXY'), g = v('GOLD'), o = v('BRENT'), y = v('USD10y'), yr = at('USD10y');
  const money = [say('the dollar', dx, MIN.dollar), say('gold', g, MIN.gold), say('Brent oil', o, MIN.oil)].filter(Boolean);
  if (money.length || yr) out.push({ k: 'Money', text: `${money.length ? `${cap(list(money))}.` : ''}${yr ? ` The US 10-year yield ${dir(y, MIN.yield) ? `${y > 0 ? 'rose' : 'fell'} to` : 'was little changed at'} ${yr.level.toFixed(2)}%.` : ''}`.trim() });
  const s = dir(sp.d1, MIN.sharesFit), Y = dir(y, MIN.yield), D = dir(dx, MIN.dollar), G = dir(g, MIN.gold), fit = [], fear = (news ?? []).filter(h => now - h.ms < 36 * 36e5 && /\b(strikes?|attacks?|houthis?|war|missiles?)\b/i.test(h.title ?? '')).length >= 2;
  if (s && fin(y)) fit.push(s < 0 ? (Y > 0 ? 'US shares fell while yields rose. Higher yields make borrowing dearer, which usually weighs on shares.' : Y < 0 ? 'US shares and yields fell together. That is what a nervous day usually looks like: money moves into government bonds, which pushes their yields down.' : 'US shares fell while yields hardly moved, so interest rates do not explain the fall.')
    : (Y > 0 ? 'US shares and yields rose together. That is what a confident day usually looks like: people expect growth and hold fewer bonds.' : Y < 0 ? 'US shares rose while yields fell. Lower yields make borrowing cheaper, which usually helps shares.' : 'US shares rose while yields hardly moved, so interest rates do not explain the rise.'));
  // the wire's own reason, when yields hardly moved and the headlines carry one (2026-12-31: the line stopped at "interest rates do not explain the fall")
  const nq = v('NQ'), oth = [nq, v('US30'), v('US2000')], wide = s && oth.every(x => fin(x) && x * s >= 0.2) && s * (nq - sp.d1) < TECH, small = wide && s * (v('US2000') - sp.d1) >= TECH;
  const wy = s && !Y ? sharesWhy(news, s, now, 36, { sp: sp.d1, nq }) : ''; if (s && !Y && fit.length && (wy || wide)) fit[0] = `US shares ${s < 0 ? 'fell' : 'rose'} although the 10-year yield hardly moved. ${wide ? `The ${s < 0 ? 'fall' : 'rise'} was broad${small ? `, and smaller companies ${s < 0 ? 'fell' : 'rose'} more` : ''}, so no single kind of company explains it. ` : ''}${wy ? `The headlines point to ${wy}${/technology/.test(wy) ? ', and technology did move more than the rest' : ', but the bond market did not react much'}.` : ''}`.trim();
  if (D && G) fit.push(D === -G ? `The dollar ${D > 0 ? 'rose and gold fell' : 'fell and gold rose'}, as they usually do: gold is priced in dollars.` : `The dollar and gold both ${D > 0 ? 'rose' : 'fell'}. They usually move in opposite directions, ${D > 0 && fear ? 'so something else was moving gold, most likely the fighting: gold usually gains when people are nervous' : 'so something else was moving gold'}.`);
  if (fit.length) out.push({ k: 'How it fits', text: fit.join(' ') });

  // Tokyo does not trade on 31 December: the price that moved was the offshore one (panel review, 1 Jan 2027: "Japan fell 0.8%")
  const as = [['JP225', tokyoShut(sp.asOf) ? 'the offshore Nikkei price (Tokyo was shut)' : 'Japan'], ['AU200', 'Australia']].map(([id, n]) => ({ n, d: v(id) })).filter(x => fin(x.d));
  const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), mv = d => (dir(d, 0.1) ? `${d > 0 ? 'rose' : 'fell'} ${Math.abs(d).toFixed(1)}%` : 'was flat');
  // Europe and China in their own lines. A market shut that day says so and gives its last close with its day, never beside the others as if it had traded
  const eu = [['DE30', 'the DAX'], ['EU50', 'the Euro Stoxx 50']].map(([id, n]) => ({ n, r: R.get(id) })).filter(x => x.r), eOld = eu.filter(x => x.r.asOf < sp.asOf), eNow = eu.filter(x => x.r.asOf === sp.asOf);
  const europe = [eNow.length ? `${cap(list(eNow.map(x => `${x.n} ${mv(x.r.d1)}`)))}.` : '', eOld.length ? `${closedMarkets(sp.asOf).DE30 ? 'Frankfurt was shut' : 'No close that day'}: ${list(eOld.map(x => `${x.n} last ${mv(x.r.d1)}`))} on ${wd(eOld[0].r.asOf)}.` : ''].filter(Boolean).join(' ');
  const cn = em?.pairs?.USDCNH, yu = cn?.ok && fin(cn.chg1d) && cn.date === sp.asOf ? cn.chg1d : null, hk = v('HK33'), ssec = v('SSEC');
  const china = [fin(yu) ? (Math.abs(yu) < 0.15 ? `The yuan hardly moved against the dollar (${yu > 0 ? 'down ' : yu < 0 ? 'up ' : ''}${Math.abs(yu).toFixed(1)}%).` : `The yuan ${yu > 0 ? 'fell' : 'rose'} ${Math.abs(yu).toFixed(1)}% against the dollar. A ${yu > 0 ? 'weaker' : 'firmer'} yuan usually ${yu > 0 ? 'weighs on' : 'helps'} the Australian and New Zealand dollars.`) : '', fin(ssec) ? `Mainland Chinese shares ${mv(ssec).replace('was flat', 'were flat')}${fin(hk) ? `; Hong Kong\u2019s ${mv(hk).replace('was flat', 'were flat')}` : ''}.` : fin(hk) ? `Hong Kong shares ${hk === 0 ? 'were flat' : mv(hk).replace('was flat', 'were flat')}.` : ''].filter(Boolean).join(' ');
  // yields that moved together across North America are one story, told once
  const ca = at('CAD10y'), fed = (story ?? []).some(x => x.k === 'The Fed' && /more rate rises/.test(x.short ?? '')), pts = b => `${b > 0 ? '+' : '\u2212'}${(Math.abs(b) / 100).toFixed(2)}`;
  const ylds = yr && dir(yr.d1, MIN.yield) ? `${ca && dir(ca.d1, MIN.yield) === dir(yr.d1, MIN.yield) ? 'US and Canadian yields' : 'US yields'} ${yr.d1 > 0 ? (yr.z >= 2 ? 'jumped' : 'rose') : yr.z <= -2 ? 'dropped' : 'fell'}${ca && dir(ca.d1, MIN.yield) === dir(yr.d1, MIN.yield) ? ' together, one story' : ''}: the US 10-year to ${yr.level.toFixed(2)}% (${pts(yr.d1)})${ca && dir(ca.d1, MIN.yield) === dir(yr.d1, MIN.yield) ? `, Canada\u2019s to ${ca.level.toFixed(2)}% (${pts(ca.d1)})` : ''}.${fed && yr.d1 > 0 ? ' The headlines point to more Fed rate rises.' : ''} ${yr.d1 > 0 ? 'Higher US yields usually lift the dollar.' : 'Lower US yields usually weigh on the dollar.'}` : '';
  return { day, asOf: sp.asOf, rows: out, europe, china, ylds, asia: as.length ? `${cap(list(as.map(x => `${x.n} ${dir(x.d, 0.1) ? `${x.d > 0 ? 'rose' : 'fell'} ${Math.abs(x.d).toFixed(1)}%` : 'was flat'}`)))}.` : '' };
}

/** L = /api/market-live .markets: what has moved most of its own normal day since 00:00 London, and what has already had a normal day's range. */
export function assetsSay(L) {
  const all = Object.entries(L ?? {}).filter(([, m]) => fin(m?.nowU) && fin(m.chgPct)).map(([id, m]) => ({ id, n: instLabel(id), ...m })); if (all.length < 5) return null;
  const by = [...all].sort((a, b) => Math.abs(b.nowU) - Math.abs(a.nowU)), big = by.filter(m => Math.abs(m.nowU) >= 1), quiet = all.filter(m => Math.abs(m.nowU) < 0.5).length, one = m => `${m.n} (${sg(m.chgPct)})`, out = [];
  out.push({ k: 'Moving most', text: big.length ? `${cap(list(big.slice(0, 4).map(one)))}${big.length > 4 ? `, and ${big.length - 4} more,` : ''} ${big.length > 1 ? 'have' : 'has'} moved further from today's open than on a normal day, most unusual for that market first.` : `Nothing has moved further than on a normal day yet. The furthest is ${one(by[0])}.` });
  out.push({ k: 'The rest', text: quiet > all.length / 2 ? `Most markets are quiet: ${quiet} of ${all.length} have made less than half a normal day's move.` : `It is a busy day: only ${quiet} of ${all.length} markets have made less than half a normal day's move.` });
  const full = all.filter(m => fin(m.rangeUsed) && m.rangeUsed >= 1).sort((a, b) => b.rangeUsed - a.rangeUsed);
  if (full.length) out.push({ k: 'Range', text: `${cap(list(full.slice(0, 4).map(m => m.n)))}${full.length > 4 ? ` and ${full.length - 4} more` : ''} ${full.length > 1 ? 'have' : 'has'} already covered a normal day's range. That counts the whole swing from low to high, not just where price is now.` });
  return { rows: out };
}
/** The card, in Today's own look. */
export const sayHtml = (x, title) => (x?.rows?.length ? `<div class="card fxm wst tdy"><div class="fxm-h"><span class="lbl">${esc(title)}</span></div>${x.rows.map(r => `<div class="wst-r tdy-r"><span class="wst-k">${esc(r.k)}</span><span class="wst-t">${esc(r.text)}</span></div>`).join('')}</div>` : '');
/** What the same markets have done since that close, so a page about Wednesday does not hide a Thursday that went the other way (2026-12-31). L = /api/market-live .markets, null while shut. */
export function sinceClose(L, { story = null, news = null, now = Date.now(), bonds = null, today = null, why = null } = {}) {
  const sh = L?.SPX500?.chgPct, uk = L?.UK100?.chgPct, one = (n, v) => (Math.abs(v) < 0.1 ? `${n} are flat` : `${n} are ${v > 0 ? 'up' : 'down'} ${Math.abs(v).toFixed(1)}%`), eq = [fin(sh) ? one('US shares', sh) : '', fin(uk) ? one('UK shares', uk) : ''].filter(Boolean);
  // with the News stories to hand: shares even when small, then oil and copper with their reasons, then gold
  if (eq.length && story) {
    const g = L?.GOLD?.chgPct, ut = bondsToday(bonds, 'USD'), w = sharesSay(news, L, now, ut), du = today?.USD, dd = fin(du) && Math.abs(du) >= 0.45 ? Math.sign(du) : 0, st = story.filter(r => r.short && /^(Oil|Copper)$/.test(r.k)).map(r => r.short);
    const gUp = fin(g) && g >= 0.3 && dd > 0, war = (news ?? []).some(h => now - h.ms < 864e5 && /\b(strikes?|attacks?|houthis?|war|missiles?)\b/i.test(h.title ?? '')), T8 = Object.entries(today ?? {}).filter(([c, v]) => NAME[c] && fin(v)).sort((a, b) => b[1] - a[1]), nmc = c => (/^(USD|EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c]);
    // the strength board names one leader only when it is clear of the next (ccyStrengthRead.js); here a second currency close behind the first is named with it
    const top2 = T8.length === 8 ? (T8[1][1] >= 0.45 && T8[0][1] - T8[1][1] < 0.5 ? `The ${nmc(T8[0][0])} and the ${nmc(T8[1][0])} are` : `The ${nmc(T8[0][0])} is`) : '';
    const R = { shares: [`${cap(eq[0])}${w.why}.${w.more}`, eq[1] ? `${eq[1]}${Math.abs(uk) >= 0.3 ? ', and we have no clear reason' : ''}.` : ''], goods: [...st, fin(g) && Math.abs(g) >= 0.3 ? `Gold is ${g > 0 ? 'up' : 'down'} ${Math.abs(g).toFixed(1)}%${dd && dd === Math.sign(g) ? ` and the dollar is ${dd > 0 ? 'up' : 'down'} too, which is unusual: they usually move in opposite directions` : ''}.${gUp && war ? ' Gold usually gains when fighting makes people nervous, and that may be the stronger pull today.' : ''}` : ''], ccy: [T8.length === 8 && T8[0][1] >= 0.45 && T8.at(-1)[1] <= -0.45 ? (a => (a.some(x => x[1]) ? `${top2} the firmest${a[0][1] ? `; the ${nmc(T8[0][0])} is up${/^(with|possibly|perhaps)/.test(a[0][1]) ? ',' : ''} ${a[0][1]}` : ''}${/ and the /.test(top2) && a[2][1] ? `; the ${nmc(a[2][0])} is up${/^(with|possibly|perhaps)/.test(a[2][1]) ? ',' : ''} ${a[2][1]}` : ''}. The ${nmc(T8.at(-1)[0])} is the softest${a[1][1] ? `, ${a[1][1]}` : ''}.` : `${top2} the firmest and the ${nmc(T8.at(-1)[0])} the softest.`))([T8[0], T8.at(-1), T8[1]].map(([c]) => [c, why?.(c) ?? ''])) : '', dd && !(T8.length === 8 && [T8[0][0], T8.at(-1)[0]].includes('USD')) ? `The dollar is ${dd > 0 ? 'up' : 'down'}.` : ''], yields: [ut?.side && !w.more ? `US yields are ${ut.side > 0 ? 'up' : 'down'} about ${(Math.abs(ut.bp) / 100).toFixed(2)} points.${ut.official ? '' : ' That is a live estimate from bond futures; the table below waits for the official figure.'}` : ''] };
    const J = a => a.filter(Boolean).join(' '), rows = [['Today: shares', R.shares], ['Today: metals and oil', R.goods], ['Today: currencies', R.ccy], ['Today: yields', R.yields]].map(([k, a]) => ({ k, text: J(a) })).filter(r => r.text);
    return { k: 'Today so far', text: rows.map(r => r.text).join(' '), rows };
  }
  const f = [['SPX500', 'US shares', MIN.shares, 1], ['GOLD', 'gold', MIN.gold], ['BRENT', 'Brent oil', MIN.oil], ['COPPER', 'copper', 1]].filter(([k]) => fin(L?.[k]?.chgPct)); if (!f.length) return null;
  const mv = f.filter(([k, , min]) => dir(L[k].chgPct, min)).map(([k, n, , many]) => `${n} ${many ? 'are' : 'is'} ${L[k].chgPct > 0 ? 'up' : 'down'} ${Math.abs(L[k].chgPct).toFixed(1)}%`); return { k: 'Today so far', text: mv.length ? `${cap(list(mv))}.` : 'Little has moved since midnight.' };
}
/** On the evening of the day itself the last close IS today's, so the day is told once (31 Dec 2026: UK shares were "up 0.5%" and, four rows on, "little changed"). o.date = the day the live prices are from. */
/** Every row under today's says which day it is about (31 Dec 2026: "gold is up 1.8%" stood over "gold fell 0.5%" with no date on either). */
export const worldHtml = (m, L = null, o = {}) => { const x = worldSay(m, o), t = x && sinceClose(L, o); if (t && o.date === x.asOf) { const f = x.rows.find(r => r.k === 'How it fits'); const T = t.rows ?? [t], sh = T.findIndex(r => r.k === 'Today: shares'), eu = x.europe ? [{ k: 'Europe', text: x.europe }] : []; x.rows = [...T.slice(0, sh + 1), ...eu, ...(x.ylds && !T.some(r => r.k === 'Today: yields') ? [{ k: 'Yields', text: x.ylds }] : []), ...T.slice(sh + 1), ...(x.china ? [{ k: 'China', text: x.china }] : []), ...(x.asia ? [{ k: 'Asia, earlier', text: x.asia }] : []), ...(o.fit ? [{ k: 'How it fits', text: o.fit }] : f ? [f] : [])]; return sayHtml(x, 'The markets in short: today'); } if (t) { if (x.china) x.rows.push({ k: 'China', text: x.china }); x.rows = x.rows.map(r => ({ ...r, k: `${x.day}: ${r.k.toLowerCase()}` })); x.rows.unshift(...(t.rows ?? [t])); } return sayHtml(x, `The markets in short: ${t ? 'today, then ' : ''}${x?.day}'s close`); };
/** story = the News tab's rows (tabsPlain.js newsSay): the reason behind the big movers, in its short form. */
export const assetsHtml = (L, story = null, o = {}) => { const x = assetsSay(L), t = (story ?? []).filter(r => r.short); if (x && t.length) x.rows.splice(1, 0, { k: 'Why', text: t.map(r => r.short).join(' ') }); const tl = tilesHtml(L, o); if (!tl || !x) return sayHtml(x, 'Today in short');
  // the tiles already show what moved and by how much: the sentences that only repeat them are behind a press, the reasons are World's own rows, so they wait here with a link to it (panel review 1 Jan 2027: the same sentences stood on both)
  const why = x.rows.filter(r => r.k === 'Why'), rest = x.rows.filter(r => r.k !== 'Why'); return tl + `<details class="tdy-n" data-keep="assets-words"><summary>Why, and who has used up a normal day</summary>${sayHtml({ rows: why }, 'Why, today')}<p class="muted" style="margin:0 0 8px;font-size:13px">The full story, with currencies and how it fits, is on <a href="#world">World ›</a></p>${sayHtml({ rows: rest }, 'Today in short')}</details>`; };
