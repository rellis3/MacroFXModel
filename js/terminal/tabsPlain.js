// js/terminal/tabsPlain.js: THE ANSWER FIRST on News, Insight, Monitor, Analytics and Book & history, in plain words.
// Owner, 2026-12-30: "to the point analysis instead of proof and reason ... teaching me how to trade macro and how systems work together or against each other"
// (plans/OWNER_DECISIONS.md, the plain-words rule). Same look as World and Assets (js/terminal/marketsPlain.js sayHtml).
// Every figure is one the panels below print. A figure that is missing leaves its words out. A headline is quoted, never paraphrased, and nothing here says where price goes next.
// Pure: no DOM, no fetch. Tested in tabsPlain.test.mjs.
import { dayWords, lastDay, sessionNow } from './shutDay.js';
import { sayHtml } from './marketsPlain.js';
import { pickHeadlines, NAME, levelOff, why, tariffOn } from './worldStoryCore.js';
import { oneLine } from './todayPlain.js';
import { leadCcy } from './movedWhyCore.js';
import { instLabel } from './commandCore.js';

const fin = v => typeof v === 'number' && Number.isFinite(v), cap = s => (s ? s[0].toUpperCase() + s.slice(1) : '');
const list = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`), sg = v => `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(1)}%`, side = (v, min) => (fin(v) && Math.abs(v) >= min ? Math.sign(v) : 0);
const tierOf = h => h?.read?.tier ?? h?.tier ?? 9, DAY = 864e5;

// ── NEWS: the two or three stories moving prices, how each usually works, and whether prices agree today ──
const RX = {
  hike: t => /\b(fed|fomc|federal reserve)\b/i.test(t) && /\b(hikes?|hiking|hawkish|raise[sd]? rates|rate rises?|rate increases?)\b/i.test(t) && !/\b(breather|pause|dovish|finished|rate cuts?|cap)\b/i.test(t),
  cut: t => /\b(fed|fomc|federal reserve)\b/i.test(t) && /\b(rate cuts?|cut(s|ting)? rates|dovish|easing)\b/i.test(t) && !/\b(hikes?|hawkish|no rate cuts?|pare|fade|without)\b/i.test(t),
  oil: t => /\b(oil|crude|wti|brent)\b/i.test(t), war: t => /\b(strikes?|attacks?|houthis?|iran|war|missiles?|sanctions?|pipeline)\b/i.test(t), copper: t => /\bcopper\b/i.test(t) && /\btariffs?\b/i.test(t),
};
/** What usually happens against what has. xs = [{ n, want: 1|-1, got: 1|0|-1 }]. One sentence, or that prices have hardly answered. */
export function check(xs) {
  const w = x => `${x.n} ${/s$/.test(x.n) ? 'are' : 'is'} ${x.got > 0 ? 'up' : 'down'}`, ok = xs.filter(x => x.got && x.got === x.want).map(w), no = xs.filter(x => x.got && x.got === -x.want).map(w);
  if (!ok.length && !no.length) return `Today ${list(xs.map(x => x.n))} ${xs.length > 1 || /s$/.test(xs[0]?.n) ? 'have' : 'has'} hardly moved.`;
  const still = xs.filter(x => x.got === 0).map(x => x.n), st = still.length ? ` ${cap(list(still))} ${still.length > 1 || /s$/.test(still[0]) ? 'have' : 'has'} hardly moved.` : '';
  if (!no.length) return still.length ? `Today only part of that shows: ${list(ok)}, but ${list(still)} ${still.length > 1 || /s$/.test(still[0]) ? 'have' : 'has'} hardly moved.` : `Today that is what we see: ${list(ok)}.`;
  return ok.length ? `Today ${list(ok)}, as usual, but ${list(no)}, so something else is pulling there.` : `Today it is the other way round: ${list(no)}, so something else is in charge.`;
}
/** Who the headlines about fighting name, most named first. Only a name that two headlines or more carry. */
const WHO = [['the Houthis', /houthis?/i], ['Saudi Arabia', /saudi/i], ['Iran', /\biran/i], ['Israel', /\bisrael/i], ['Russia', /\brussia/i], ['Ukraine', /ukrain/i], ['Iraq', /\biraq/i], ['Libya', /libya/i], ['Venezuela', /venezuela/i]];
export const whoOf = hs => WHO.map(([n, rx]) => ({ n, c: hs.filter(h => rx.test(h.title)).length })).filter(x => x.c >= 2).sort((a, b) => b.c - a.c).slice(0, 3).map(x => x.n);
/** An attack that is being weighed, when two headlines or more say so: "reports that Trump is weighing new strikes on Iran" (31 Dec 2026: the page named the fighting and left out the news that moved oil). */
export function threatOf(hs) {
  const by = new Map(); for (const h of hs) { const t = h.title; if (!/\b(weigh\w*|consider\w*|threaten\w*)\b/i.test(t) || !/\b(strikes?|attacks?)\b/i.test(t)) continue;
    const a = /\btrump\b/i.test(t) ? 'Trump' : /\b(US|U\.S\.|Washington)\b/.test(t) ? 'the US' : /\bisrael/i.test(t) ? 'Israel' : '', on = WHO.filter(([n]) => n !== a && n !== 'the Houthis').find(([, rx]) => rx.test(t))?.[0]; if (!a || !on) continue; const k = on, x = by.get(k) ?? { on, n: 0, a }; x.n++; if (a === 'Trump') x.a = a; by.set(k, x); }
  return [...by.values()].filter(x => x.n >= 2).sort((a, b) => b.n - a.n)[0] ?? null;
}
/** How much of the day's furthest move has gone again: "about half of its first jump has gone", or ''. m = one market of the live layer. */
export function gaveBack(m) {
  const up = m?.nowU > 0, far = up ? m?.highU : fin(m?.lowU) ? Math.abs(m.lowU) : null, now = Math.abs(m?.nowU ?? NaN); if (!fin(far) || !fin(now) || far < 1.5) return '';
  // the peak itself, where the day's high and open are held: "half of its first jump has gone" stood beside two figures that made it a third (1 Jan 2027)
  const g = (far - now) / far, pk = fin(m.open) && m.open > 0 && fin(up ? m.hi : m.lo) ? Math.abs((up ? m.hi : m.lo) / m.open - 1) * 100 : null; if (g >= 0.28 && pk) return `it was ${up ? 'up' : 'down'} ${pk.toFixed(1)}% at its ${up ? 'highest' : 'lowest'}`; return g < 0.28 ? '' : `about ${g < 0.42 ? 'a third' : g < 0.59 ? 'half' : g < 0.71 ? 'two thirds' : 'three quarters'} of its first ${up ? 'jump' : 'fall'} has gone`;
}
const MET = { SILVER: /\bsilver\b/i, PLATINUM: /\bplatinum\b/i, PALLADIUM: /\bpalladium\b/i, NATGAS: /natural gas|nat gas/i, BTCUSD: /bitcoin/i, US30: /\bdow\b/i, NQ: /nasdaq/i, DE30: /\bdax\b/i, US2000: /russell/i };
/** i = storyData inputs (news, live, today). -> { rows } or null. */
const dayOf = ms => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
export function newsSay(i) {
  const now = sessionNow(i?.live, i?.now ?? Date.now()), m = i?.live?.markets ?? {}, d = k => m[k]?.chgPct, H = (i?.news ?? []).filter(h => h?.title && fin(h.ms) && now - h.ms < DAY && h.ms <= now + 6e4 && tierOf(h) <= 3), hit = f => H.filter(h => f(h.title)), out = [], told = new Set();
  // news that broke after the last session closed cannot be why it moved: it gets its own line, which is what matters for the next open
  const real = i?.now ?? Date.now(), late = now < real ? pickHeadlines(i.news?.filter(h => h.ms > now), { now: real, max: 2, hours: 72 }) : [], since = late.length ? { k: 'Since the close', text: `New while the markets have been shut, so no price has answered yet: ${list(late.map(h => `\u201C${h.title}\u201D`))}.` } : null;
  if (!H.length) return since ? { rows: [since] } : null;
  const c = k => side(i.today?.[k], 0.45), px = (k, min) => side(d(k), min), W = k => (fin(i.today?.[k]) ? why(k, { ...i, today: i.today[k], week: i.week?.[k], now }) : null), quote = hs => { const h = [...hs].sort((a, b) => /\d%/.test(b.title) - /\d%/.test(a.title) || tierOf(a) - tierOf(b) || b.ms - a.ms)[0]; return h ? ` \u201C${h.title.replace(/\s+-\s+Reuters$/, '').replace(/^investingLive [^:]{3,40}:\s*/, '')}\u201D (${[String((Array.isArray(h.sources) ? h.sources[0] : h.source) ?? '').split('/').at(-1), `${dayOf(h.ms) === dayOf(now) ? '' : `${new Date(h.ms).toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short' })} `}${new Date(h.ms).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' })}`].filter(Boolean).join(', ')}).` : ''; };
  const oilNews = hit(t => RX.oil(t)), o = d('BRENT') ?? d('WTI');
  if (side(o, 1) && oilNews.length) {
    const war = oilNews.filter(h => RX.war(h.title)), up = o > 0, th = up ? threatOf(H) : null, who = list(whoOf(H.filter(h => RX.war(h.title) && !(th && threatOf([h, h])))).filter(n => n !== th?.on)), fight0 = who ? `fighting involving ${who}` : 'fighting near the countries that pump it', fight = th ? `reports that ${th.a} is weighing new strikes on ${th.on}${who ? `, and on ${fight0}` : ''}` : fight0; ['BRENT', 'WTI'].forEach(k => told.add(k));
    // the core's reason rule: a currency that went the usual way but not when oil did does not have oil as its reason, and this row says so too
    const no = [['CAD', 'oil', 1], ['JPY', 'oilimp', -1]].filter(([k, f, w]) => c(k) === (up ? w : -w) && W(k)?.fitOf?.[f] === false).map(([k]) => `the ${NAME[k].replace('Yen', 'yen')}`), offOil = no.length ? `${cap(list(no))} ${no.length > 1 ? 'have' : 'has'} moved that way today, but not closely with oil, so oil is not the proven reason.` : '';
    const rest0 = [{ n: 'the Canadian dollar', want: up ? 1 : -1, got: c('CAD') }, { n: 'the yen', want: up ? -1 : 1, got: c('JPY') }].filter(x => !no.includes(x.n));
    out.push({ s: Math.abs(m.BRENT?.nowU ?? 1), k: 'Oil', short: `Oil is ${up ? 'up' : 'down'} ${Math.abs(o).toFixed(1)}%${up && war.length ? ` on ${fight}, which makes people worry about supply` : ''}.`, text: `Oil is ${up ? 'up' : 'down'} ${Math.abs(o).toFixed(1)}% today.${up && war.length ? ` ${th ? `Headlines say ${th.a} is weighing new strikes on ${th.on}${who ? `, and there is ${fight0}` : ''}. That` : cap(fight.replace('pump it', 'pump oil'))} makes people worry that less will reach the market.` : quote(oilNews)} ${up ? 'Dearer' : 'Cheaper'} oil usually ${up ? 'helps' : 'hurts'} the Canadian dollar, because Canada sells it, and ${up ? 'hurts' : 'helps'} the yen, because Japan buys its oil from abroad. ${offOil}${rest0.length ? `${offOil ? ' ' : ''}${check(rest0)}` : ''}${side(o, 1) === c('CAD') && side(d('USDCAD'), 0.03) === c('CAD') ? ` Against the US dollar, though, the Canadian dollar is ${c('CAD') > 0 ? 'down' : 'up'}.` : ''}` });
  }
  const cu = hit(RX.copper), cd = d('COPPER');
  const cb = gaveBack(m.COPPER), cg = cb ? `, though ${cb}` : '';
  if (cu.length && side(cd, 1)) { told.add('COPPER'); out.push({ s: Math.abs(m.COPPER?.nowU ?? 1), k: 'Copper', short: `Copper is ${cd > 0 ? 'up' : 'down'} ${Math.abs(cd).toFixed(1)}% on news of a US import tax${cg}. That lifts the US price; it does not mean the world wants more copper.`, text: `Copper is ${cd > 0 ? 'up' : 'down'} ${Math.abs(cd).toFixed(1)}% today on news of a US import tax${cg}.${quote(cu)} A tax like that lifts the price inside the US. It does not mean the world wants more copper, so it is a weaker reason than usual for the Australian dollar to rise.${(w => (w?.dir > 0 && w.fitOf.metals === false ? ' Today the two have not moved together through the day.' : ''))(W('AUD'))}` }); }
  const hk = hit(RX.hike), ct = hit(RX.cut), F = hk.length >= 2 && hk.length >= ct.length * 2 ? 1 : ct.length >= 2 && ct.length >= hk.length * 2 ? -1 : 0;
  // gold rising against a strong dollar and higher expected rates: say the likeliest other force only when the headlines carry it, and as what usually happens (2026-12-31)
  const gUp = F > 0 && px('GOLD', 0.3) > 0, scare = H.some(h => tierOf(h) <= 2 && RX.war(h.title)), goldWhy = gUp && scare ? ' Gold usually gains when fighting makes people nervous, and that may be the stronger pull today. It is a general reason: we cannot match the rise to one headline.' : '';
  if (F) out.push({ s: 1.5, k: 'The Fed', short: `The Fed headlines point to ${F > 0 ? 'more rate rises, which usually lifts the dollar' : 'rate cuts, which usually weighs on the dollar'}.${gUp ? ` Gold is up anyway${scare ? ': it usually gains when fighting makes people nervous' : ', which is unusual'}.` : ''}`, text: `The headlines point to ${F > 0 ? 'more US interest rate rises' : 'US interest rate cuts'}.${quote(F > 0 ? hk : ct)}${(b => (fin(b) && Math.sign(b) === F && Math.abs(b) >= 10 ? ` Rate futures themselves price ${F > 0 ? 'rises' : 'cuts'} adding up to about ${(Math.abs(b) / 100).toFixed(2)} points over the next year, about ${(Math.abs(b) / 25).toFixed(1).replace(/\.0$/, '')} steps of 0.25.` : ''))((i.priced?.rows ?? []).find(r => r.ccy === 'USD')?.market?.m12?.bp)} ${F > 0 ? 'Higher' : 'Lower'} US rates usually ${F > 0 ? 'lift the dollar and weigh on gold and shares' : 'weigh on the dollar and help gold and shares'}. ${check([{ n: 'the dollar', want: F, got: c('USD') }, { n: 'gold', want: -F, got: px('GOLD', 0.3) }, { n: 'US shares', want: -F, got: px('SPX500', 0.3) }])}${goldWhy}${c('USD') === F && W('USD')?.fitOf?.bonds === false ? ' US yields and the dollar did not move closely together today, though, so read this as a possible reason and not a proven one.' : ''}` });
  out.sort((a, b) => b.s - a.s);
  if (!out.length) { const h = pickHeadlines(i.news, { now, max: 1 })[0]; out.push({ k: 'The story', text: h ? `No single story is moving prices. The headline rated highest: \u201C${h.title}\u201D.` : 'No headline of the last day is rated as moving markets.' }); }
  const wk = ms => new Date(ms).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' });
  for (const k of ['CAD', 'EUR', 'JPY', 'CHF', 'AUD', 'GBP', 'NZD']) { const t = tariffOn(i.official, k, now); if (t) { const g = c(k); out.push({ k: 'Tariffs', text: `The White House announced ${fin(t.ms) ? `on ${wk(t.ms)} ` : ''}${t.up ? 'higher' : 'lower'} tariffs: \u201C${t.title.replace(/^Fact Sheet:\s*/i, '')}\u201D. That usually ${t.up ? 'hurts' : 'helps'} the ${NAME[k].replace(/^(Yen|Euro|Pound)$/, s => s.toLowerCase())}, because ${t.up ? 'it makes that country\u2019s goods dearer in the US' : 'it makes that country\u2019s goods cheaper in the US'}. ${g === 0 ? 'So far today it has barely moved against the others.' : `Today it is ${g > 0 ? 'up' : 'down'} against the others${g === (t.up ? -1 : 1) ? ', which fits, but we cannot prove the link' : ', so something else is stronger'}.`}` }); break; } }
  if (F) told.add('GOLD');
  // the other US share indices that went with the S&P 500 are the same story, not a move without a reason (1 Jan 2027: the Dow "moved more than on a normal day too", with none given)
  const spx = m.SPX500?.chgPct; if (fin(spx) && Math.abs(spx) >= 0.3) for (const k of ['SPX500', 'NQ', 'US30', 'US2000']) if (Math.sign(m[k]?.chgPct) === Math.sign(spx)) told.add(k);
  const rest = Object.entries(m).filter(([k, x]) => !(NAME[k.slice(0, 3)] && NAME[k.slice(3)]) && !told.has(k) && fin(x?.nowU) && fin(x.chgPct) && Math.abs(x.nowU) >= 1).sort((a, b) => Math.abs(b[1].nowU) - Math.abs(a[1].nowU)).slice(0, 4);
  if (rest.length) out.push({ k: 'Also moving', text: `${cap(list(rest.map(([k, x]) => `${instLabel(k)} (${sg(x.chgPct)})`)))} ${rest.length > 1 ? 'have' : 'has'} moved more than on a normal day too. ${(() => { const metal = k => /^(SILVER|PLATINUM|PALLADIUM)$/.test(k), named = k => H.some(h => MET[k]?.test(h.title)), linked = told.has('COPPER') && rest.some(([k]) => metal(k)), no = rest.map(([k]) => k).filter(k => !(linked && metal(k)) && !named(k)); return [linked ? 'No headline explains the metals; they moved on the same day as the copper news, which may be linked.' : '', no.length ? `We hold no clear reason for ${no.length === rest.length ? (rest.length > 1 ? 'these' : 'it') : list(no.map(instLabel))}.` : ''].filter(Boolean).join(' '); })()}`.trim() });
  // the day's strongest and weakest currency always get a line, with the newest headline about each or the plain fact that there is none (31 Dec 2026: the euro was the weakest and was not mentioned)
  // why it is there is the core's own sentence, word for word (31 Dec 2026: this row kept a reason of its own and gave the franc a different one)
  const S = Object.entries(i.today ?? {}).filter(([k, v]) => NAME[k] && fin(v)).sort((a, b) => b[1] - a[1]), ends = S.filter(e => Math.abs(e[1]) >= 0.95);
  if (ends.length) out.push({ k: 'Currencies', text: `${ends.map(([k]) => oneLine(W(k))).filter(Boolean).join(' ')} The full reasons are on Currencies.` });   // "strong today", never "the strongest": only the strength board's own rule names a leader (31 Dec 2026)
  // the weekend and holidays: the prices are the last session's, so the words say so
  const w = s => dayWords(s, i.live, i.now ?? Date.now());
  return { rows: [...(since ? [since] : []), ...out].map(({ k, text, short }) => ({ k, text: w(text), ...(short ? { short: w(short) } : {}) })) };
}
export const newsHtml = i => sayHtml(newsSay(i), `What the news means${lastDay(i?.live, i?.now ?? Date.now()) ? '' : ' today'}`);

/** The Trader's read is the evidence and the checks (one job a tab, panel review 1 Jan 2027): copper, oil and the currencies are told on Today, so it opens on the lines Today leaves out. */
const LEFT = /^(Since the close|Tariffs|Also moving)$/;
export const readHtml = i => { const rows = (newsSay(i)?.rows ?? []).filter(r => LEFT.test(r.k)).map(r => ({ k: r.k, text: r.short ?? r.text }));
  return `${rows.length ? sayHtml({ rows }, 'What the Overview leaves out') : ''}<p class="muted" style="margin:0 0 12px;font-size:13px">What moved and why is on the <a href="#overview">Overview ›</a>. Here: the evidence, and the checks traders run on a move.</p>`; };

// ── INSIGHT: what is out of the ordinary, why it matters, and that the rest is normal ──
// the same line the board under it calls hot (unusualView.js, the 95th percentile): the card counted from the 90th, so the two gave different numbers of unusual markets
const HOT = 0.95, YIELDS = { us2y: '2-year', us5y: '5-year', us10y: '10-year', us30y: '30-year' };
const NM = { ccc: 'the extra yield on the riskiest company debt', hy: 'the extra yield on risky company debt', ig: 'the extra yield on safer company debt', oil: 'oil', brent: 'oil', dxyIce: 'the dollar index', dxy: 'the dollar index', vix: 'the VIX fear gauge', gvz: 'the price of gold options', ovx: 'the price of oil options', rvx: 'the price of options on small US companies', move: 'the price of bond options', bei: 'the inflation rate US bond buyers expect', skew: 'the price of insurance against a crash', btc: 'bitcoin' };
const WHY = { ccc: 1, hy: 1, ig: 1 };
/** rank = unusualCore.js rankBundle(). -> { rows } or null. */
export function unusualSay(rank) {
  const R = (rank?.rows ?? []).filter(r => !r.stale && fin(r.score)); if (R.length < 10) return null;
  const by = new Map(R.map(r => [r.key, r])), hot = R.filter(r => r.score >= HOT), out = [], used = new Set(), lvl = r => (r?.driver?.id === 'level' ? r.level.side : null), yrs = r => { const n = Math.round(r.years); return `${n} year${n === 1 ? '' : 's'}`; };
  const y = hot.filter(r => YIELDS[r.key] && lvl(r)), hi = y.filter(r => lvl(r) === 'high'), lo = y.filter(r => lvl(r) === 'low'), Y = hi.length >= 2 ? hi : lo.length >= 2 ? lo : [];
  if (Y.length) {
    const up = Y === hi, t = by.get('us10y') ?? Y[0]; for (const r of R) if (YIELDS[r.key] || r.key === 'tips') used.add(r.key);
    const dx = by.get('dxyIce') ?? by.get('dxy'), p = dx?.level?.pct, fit = !fin(p) ? '' : up ? (p >= 0.8 ? ' The dollar is high as well, so the two fit together.' : p <= 0.5 ? ' The dollar is not high, so the two are pulling against each other.' : '') : p <= 0.2 ? ' The dollar is low as well, so the two fit together.' : p >= 0.5 ? ' The dollar is not low, so the two are pulling against each other.' : ''; if (fit.includes('as well')) { used.add('dxyIce'); used.add('dxy'); }
    out.push({ k: 'US yields', text: `US government bond yields are close to their ${up ? 'highest' : 'lowest'} in ${yrs(t)}: the ${YIELDS[t.key]} pays ${t.last.toFixed(2)}%. ${up ? 'High yields usually support the dollar and weigh on gold and shares, because safe bonds pay well.' : 'Low yields usually weigh on the dollar and help gold and shares, because safe bonds pay little.'}${fit}` });
  }
  const seen = new Set(), say = r => { const n = NM[r.key] ?? r.label; if (seen.has(n)) return null; seen.add(n); const k = +String(r.driver.id).slice(1);
    return lvl(r) ? `${n} is close to its ${lvl(r) === 'high' ? 'highest' : 'lowest'} in ${yrs(r)}` : `${n} has had an unusually big ${r.moves[k].chg > 0 ? 'rise' : 'fall'} ${k === 1 ? 'in one day' : `over ${k} trading days`} (${r.moves[k].text.replace(/^-/, '\u2212')})`; };
  const oth = hot.filter(r => !used.has(r.key)), top = oth.map(r => [r, say(r)]).filter(x => x[1]).slice(0, 3);
  if (top.length) out.push({ k: Y.length ? 'Also' : 'Unusual', text: `${cap(top.map(x => x[1]).join('; '))}.${top.some(([r]) => WHY[r.key] && lvl(r) === 'high') ? ' When lenders ask more from weak companies, they are getting careful, which is usually an early sign of worry.' : ''}` });
  if (!out.length) out.push({ k: 'Unusual', text: 'Nothing on this board is far from its own normal. Quiet days are the usual kind.' });
  else out.push({ k: 'The rest', text: `${R.length - hot.length} of the ${R.length} markets and rates here are within their normal range.` });
  return { rows: out };
}
export const unusualSayHtml = rank => sayHtml(unusualSay(rank), 'What is unusual, in short: to the last close');

// ── MONITOR: the reader's own list ──
/** rs = monitorCore.js buildRows() names in order; live = /api/market-live .markets. -> { rows } or null. */
export function monitorSay(insts, live, us2y = null) {
  const xs = (insts ?? []).map(id => ({ id, n: instLabel(id), ...(live?.[id] ?? {}) })).filter(x => fin(x.nowU) && fin(x.chgPct)); if (xs.length < 2) return null;
  const by = [...xs].sort((a, b) => Math.abs(b.nowU) - Math.abs(a.nowU)), big = by.filter(x => Math.abs(x.nowU) >= 1), one = x => `${x.n} (${sg(x.chgPct)})`, out = [];
  out.push({ k: 'Moving most', text: big.length ? `${cap(list(big.slice(0, 3).map(one)))} ${big.length > 1 ? 'have' : 'has'} moved further from today's open than on a normal day.${big.length > 3 ? ` So have ${big.length - 3} more on this list.` : ''}` : `Nothing on this list has moved further than on a normal day. The furthest is ${one(by[0])}.` });
  // seven dollar pairs that moved one way are one story, not seven (panel review, 1 Jan 2027)
  const usd = xs.filter(x => /^(USD[A-Z]{3}|[A-Z]{3}USD)$/.test(x.id) && x.id !== 'BTCUSD' && Math.abs(x.chgPct) >= 0.05).map(x => (x.id.startsWith('USD') ? x.chgPct : -x.chgPct)), up = usd.filter(v => v > 0).length, n = Math.max(up, usd.length - up);
  if (usd.length >= 3 && n / usd.length >= 0.75) out.push({ k: 'One story', text: `${n === usd.length ? `All ${n}` : `${n} of the ${usd.length}`} dollar pairs here are the same move: the dollar ${up === n ? 'up' : 'down'}.${fin(us2y) && Math.abs(us2y) >= 5 && Math.sign(us2y) === (up === n ? 1 : -1) ? ` The US 2-year yield ${us2y > 0 ? 'rose' : 'fell'} ${(Math.abs(us2y) / 100).toFixed(2)} points that day, which usually ${us2y > 0 ? 'lifts' : 'weighs on'} the dollar.` : ''}` });
  const u = xs.filter(x => fin(x.rangeUsed)).sort((a, b) => b.rangeUsed - a.rangeUsed);
  if (u.length >= 2) { const full = u.filter(x => x.rangeUsed >= 1); out.push({ k: 'Room left', text: full.length ? `${cap(list(full.slice(0, 4).map(x => x.n)))}${full.length > 4 ? ` and ${full.length - 4} more` : ''} ${full.length > 1 ? 'have' : 'has'} already had more than a normal day's range, high to low. ${full.length === u.length ? '' : `${u.at(-1).n} has used the least.`}`.trim() : `None has used up a normal day's range yet. ${u[0].n} has used the most (${Math.round(u[0].rangeUsed * 100)}%) and ${u.at(-1).n} the least (${Math.round(u.at(-1).rangeUsed * 100)}%).` }); }
  return { rows: out };
}
export const monitorSayHtml = (insts, live, us2y = null) => sayHtml(monitorSay(insts, live, us2y), 'Your list in short');

// ── ANALYTICS, THE DESK'S RECORD ──
/** hist = /api/desk-history. The same days and sums as the chart under it (trackChart): counted days when there are any. */
export function recordSay(hist) {
  const all = (hist?.rows ?? []).filter(r => fin(r.score?.S)), rows = all.some(r => r.score.counts) ? all.filter(r => r.score.counts) : all; if (rows.length < 5) return null;
  const sum = k => rows.reduce((a, r) => a + (fin(r.score[k]) ? r.score[k] : 0), 0), S = sum('S'), C = sum('control'), won = rows.filter(r => r.score.S > 0).length, u = v => `${Math.abs(v).toFixed(1)} normal day's moves`;
  return { rows: [
    { k: 'So far', text: `The desk's practice calls are ${S >= 0 ? 'ahead' : 'behind'} by about ${u(S)} in total over ${rows.length} days, with ${won} winning days. A much simpler version, one analyst alone, is ${C >= 0 ? 'ahead' : 'behind'} by ${Math.abs(C).toFixed(1)}.` },
    { k: 'What it means', text: rows.length < 120 ? `It is too early to say the calls work: ${rows.length} days can come out like this by luck. The record is judged at 120 days.` : 'The record has reached the 120 days it is judged on.' },
    { k: 'How to use it', text: 'Use the site to understand why markets are moving, not to copy its calls.' },
  ] };
}
export const recordHtml = hist => sayHtml(recordSay(hist), 'The record in short');

// ── BOOK & HISTORY ──
/** hist = bookIntel.js rankHistory() (null until it has loaded, or when this login may not read it); reg = /api/regime. */
export function bookSay({ hist = null, reg = null } = {}) {
  const out = [], s = reg?.now?.scores, w = (v, up, dn) => (Math.abs(v) < 0.1 ? 'flat' : v > 0 ? up : dn);
  if (fin(+s?.growth) && fin(+s?.inflation) && s.growth != null && s.inflation != null) {
    const g = w(+s.growth, 'picking up', 'fading'), f = w(+s.inflation, 'picking up', 'fading');
    out.push({ k: 'The economy', text: `${g === f ? `US growth and inflation are both ${g}` : `US growth is ${g} and inflation is ${f}`}. ${f === 'picking up' ? 'Rising inflation usually makes central banks raise rates or keep them high.' : f === 'fading' ? 'Falling inflation usually gives central banks room to cut rates.' : 'Steady inflation usually leaves central banks watching growth.'}` });
  }
  const r = hist?.meanRho, n = hist?.rhoN ?? 0;
  if (fin(r) && n) out.push({ k: 'The ranking', text: `${Math.abs(r) < 0.2 || n < 20 ? `The desk ranks the currencies each morning. Over ${n} days that order has matched how they finished about as well as chance, so do not lean on it.` : r < 0 ? `The desk ranks the currencies each morning. Over ${n} days they have tended to finish the other way round, so do not lean on it.` : `The desk ranks the currencies each morning. Over ${n} days that order has matched how they finished better than chance would.`}` });
  return out.length ? { rows: out } : null;
}
export const bookHtml = x => sayHtml(bookSay(x), 'History in short');

if (typeof document !== 'undefined') globalThis.tabsPlain = { recordHtml, bookHtml };
