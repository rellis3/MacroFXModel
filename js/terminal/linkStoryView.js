// js/terminal/linkStoryView.js: draws js/terminal/linkStoryCore.js on the tabs that hold the evidence: [data-lnk="rates"] (Rates), [data-lnk="data"] (Macro, Economy),
// [data-lnk="credit"] (Macro, Credit), [data-lnk="world"] and [data-lnk="assets"] (js/terminal/marketsPlain.js), [data-lnk="news"] (js/terminal/tabsPlain.js) and [data-ccy-story] (Currencies). Figures from the loader Today and Pair share (js/terminal/storyData.js).
import { dayWords, lastDay, pricesToday, sessionNow, shutLine } from './shutDay.js';
import { loadStory, storyInputs } from './storyData.js';
import { bondsToday, NAME } from './worldStoryCore.js';
import { EIGHT, sinceYesterday, sinceHtml, deepDigest, digestHtml, ratesMeaning, dataMeaning, meaningHtml, creditMeaningHtml, ccyStory, ccyStoryHtml, whyWords, CSS } from './linkStoryCore.js';
import { worldHtml, assetsHtml, sharesSay } from './marketsPlain.js';
import { newsHtml, newsSay, readHtml } from './tabsPlain.js';
import { howItFits } from './todayPlain.js';
import { economyLead } from './macroLeadCore.js';
import { pairName } from './ccyLineView.js';
import { pushRows, pushHtml, CSS as PUSH_CSS } from './pushPicture.js';
import { ccyPicHtml, CSS as CPC_CSS } from './ccyPicture.js';
import { shownAll } from '../core/surpriseShown.js';
import { dayLineHtml, crosshair, CSS as DAY_CSS } from './dayLine.js';
import { CSS as ECM_CSS } from './economyMap.js';
import { ccysOf } from '../core/marketCcys.js';
import { CHAIN_LINKS } from '../macroChain.js';

/* global E */
if (typeof document !== 'undefined' && !globalThis.linkStory) {
  if (!document.getElementById('lnk-css')) { const st = document.createElement('style'); st.id = 'lnk-css'; st.textContent = CSS + PUSH_CSS + CPC_CSS + DAY_CSS + ECM_CSS; document.head.appendChild(st); }
  const vis = e => !!e && e.offsetParent !== null, put = (b, t0) => { const si = storyInputs(), t = si ? dayWords(t0, si.live, si.now) : t0; if (b.lnkHtml !== t || (t && !b.firstChild)) { const op = [...b.querySelectorAll('details')].map(d => d.open); b.innerHTML = t; b.lnkHtml = t; b.querySelectorAll('details').forEach((d, n) => { if (op[n]) d.open = true; }); } b.dataset.done = '1'; }, hosts = () => [...document.querySelectorAll('[data-lnk],[data-ccy-story],[data-new-since],[data-deep-digest]')].filter(b => vis(b.parentElement));
  // one market's own reason, for its Assets card: only a story told about that market itself. '' keeps the card's own headline line
  const IDX = /^(SPX500|NQ|US30|US2000)$/, METAL = /^(SILVER|PLATINUM|PALLADIUM)$/, sameStory = (n, i) => { const M = i?.live?.markets, c = M?.[n]?.chgPct, sp = M?.SPX500?.chgPct, now = i?.now ?? Date.now(), R = newsSay(i)?.rows ?? [];
    if (IDX.test(n) && Math.abs(sp) >= 0.3 && Math.sign(c) === Math.sign(sp)) return `US shares are ${sp > 0 ? 'up' : 'down'} together today${sharesSay(i.news, M, sessionNow(i.live, now), bondsToday(i.bonds, 'USD')).why}.`;
    if (n === 'GOLD' && c > 0 && R.some(r => /usually gains when fighting/.test(r.text))) return 'Gold usually gains when fighting makes people nervous. That is a general reason: we cannot match the rise to one headline.';
    if (METAL.test(n) && c > 0 && M?.COPPER?.chgPct > 0 && R.some(r => r.k === 'Copper')) return 'No headline explains it. It rose on the same day as the copper news, which may be linked.'; return ''; };
  const OWN = { COPPER: 'Copper', WTI: 'Oil', BRENT: 'Oil' }, whyHtml = (n, i) => { const c = i?.live?.markets?.[n]?.chgPct, t0 = i && OWN[n] ? newsSay(i)?.rows?.find(r => r.k === OWN[n])?.short : '', t = t0 && n === 'WTI' && Number.isFinite(c) ? t0.replace(/^Oil (?:is|was) (up|down) [\d.]+%/, `This oil is ${c > 0 ? 'up' : 'down'} ${Math.abs(c).toFixed(1)}%`) : t0; const u = i?.live?.markets?.[n]?.nowU, ss = t || !i || !(Math.abs(u) >= 1) ? '' : sameStory(n, i); if (ss) return `<div class="nt-latest"><div style="font-size:13px">${ss}</div></div>`; return t ? `<div class="nt-latest"><span class="muted">why, from today's headlines:</span><div style="font-size:13px">${t}</div></div>` : ccysOf(n).length !== 2 && Math.abs(u) >= 2 ? '<div class="nt-latest"><div style="font-size:13px">A big move, and we have no clear reason for it.</div></div>' : ''; };
  // a pair with no headline of its own is told by its stronger side, in the strength board's figures (panel review, 1 Jan 2027: "AUD/NZD rose because the Australian dollar was the firmest")
  const legHtml = (n, i) => { const [a, b] = ccysOf(n), t = i?.today, va = t?.[a], vb = t?.[b], u = i?.live?.markets?.[n]?.nowU; if (!(Math.abs(u) >= 1) || !Number.isFinite(va) || !Number.isFinite(vb) || Math.sign(va - vb) !== Math.sign(u)) return '';
    const S = Object.entries(t).sort((x, y) => y[1] - x[1]), nm = c => `the ${/^(USD|EUR|GBP|JPY)$/.test(c) ? NAME[c].toLowerCase() : NAME[c]}`, k = Math.abs(va) >= Math.abs(vb) ? a : b, o = k === a ? b : a, end = S[0][0] === k ? 'the firmest' : S.at(-1)[0] === k ? 'the softest' : t[k] > 0 ? 'firm' : 'soft', w = nm(k), both = Math.abs(t[o]) >= 0.6 * Math.abs(t[k]);
    return `<div class="nt-latest"><div style="font-size:13px">Mostly ${w}: it was ${end} against the other majors today${both ? `, and ${nm(o)} was ${t[o] > 0 ? 'firm' : 'soft'}` : ''}.</div></div>`; };
  // a currency's line and picture, wherever a page leaves a slot for it: the desk run's eight cards and the pop-up
  const rowsOf = (i, xs = EIGHT.filter(c => Number.isFinite(i.today?.[c])).map(c => ccyStory(c, i))) => pushRows(xs, i.today, i.live?.markets, shownAll(i.sz?.data?.releases, i.now ?? Date.now()));
  const picOf = (c, i, rows) => ccyPicHtml(rows.find(r => r.ccy === c), { split: i.split, date: i.live?.date });
  const fillPics = (root = document, rows = null) => { const E8 = [...root.querySelectorAll('[data-ccy-pic]')], i = E8.length ? storyInputs() : null; if (!i) return; const R = rows ?? rowsOf(i); for (const e of E8) { const h = dayWords(picOf(e.dataset.ccyPic, i, R), i.live, i.now); if (e.picHtml !== h) { e.innerHTML = h; e.picHtml = h; } } };
  let pick = null, mb = null, asked = false, wasOpen = null;
  // the Deep dive's two slow reads (long-run value, option skew), asked for once an hour when its digest is on screen
  const X = { at: 0, fv: null, skew: null }, extra = () => { if (Date.now() - X.at < 36e5) return; X.at = Date.now(); for (const [k, u] of [['fv', 'fair-value'], ['skew', 'options-skew']]) fetch(`/api/${u}`, { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { if (j?.ok) { X[k] = j; paint(); } }).catch(() => {}); };
  const board = () => { let e = null; try { e = typeof E === 'undefined' ? null : E?.['macro-engines-board']; } catch { e = null; } if (e?.cells) return e; if (!mb && !asked) { asked = true; fetch('/api/macro-engines-board', { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).then(j => { mb = j; paint(); }).catch(() => {}); } return mb; };
  /** The one line at the top of every page while the markets are shut. */
  const shut = () => { const nav = document.getElementById('tabs'), t = shutLine(storyInputs()?.live ?? globalThis.liveLayer?.payload?.()); let p = document.getElementById('shut-line'); if (!t) { p?.remove(); return; } if (!p && nav) { p = document.createElement('p'); p.id = 'shut-line'; p.setAttribute('role', 'status'); nav.after(p); } if (p && p.textContent !== t) p.textContent = t; };
  addEventListener('marketlive', shut);
  function paint() {
    shut();
    const i = storyInputs(); if (!i) return;
    for (const b of hosts()) try {
      const k = b.dataset.lnk;
      if (k === 'rates') put(b, meaningHtml(ratesMeaning(i)));
      else if (k === 'data') { const m = board(); put(b, m ? meaningHtml(dataMeaning(i, economyLead({ mb: m, now: i.now }).rows)) : ''); }
      else if (k === 'world') put(b, worldHtml(i.monitor, i.live?.markets && (pricesToday(i.live, i.now) || lastDay(i.live, i.now)) ? i.live.markets : null, { em: i.em, story: newsSay(i)?.rows ?? [], news: i.news, now: sessionNow(i.live, i.now), bonds: i.bonds, today: i.today, why: c => whyWords(c, i), date: i.live?.date, fit: i.today ? howItFits({ ok: true, ccys: Object.entries(i.today).map(([ccy, score]) => ({ ccy, score })) }, i) : '' }));
      else if (k === 'news') { put(b, newsHtml(i) + dayLineHtml(i)); if (!b.dataset.dlnX) { b.dataset.dlnX = '1'; crosshair(b); } }
      else if (k === 'yields') { const u = !pricesToday(i.live, i.now) ? null : bondsToday(i.bonds, 'USD'); put(b, u?.side ? `<p class="lnk-say" style="margin:0 0 10px"><b>US yields are ${u.side > 0 ? 'up' : 'down'} about ${(Math.abs(u.bp) / 100).toFixed(2)} points today</b>${u.official ? ' (the official two-year figure, which the figures below include).' : ' (a live estimate from bond futures). The figures below stop at the last close.'}</p>` : ''); }
      else if (k === 'why') { const t = whyHtml(b.dataset.why, i) || (ccysOf(b.dataset.why).length === 2 ? legHtml(b.dataset.why, i) : ''); if (t) put(b, t); else b.dataset.done = '1'; }
      else if (k === 'read') put(b, readHtml(i));
      else if (k === 'assets') put(b, assetsHtml(i.live?.markets, newsSay(i)?.rows, { monitor: i.monitor, em: i.em, day: i.live?.date ?? null }));
      else if (k === 'credit') put(b, creditMeaningHtml(i, CHAIN_LINKS));
      else if ('newSince' in b.dataset) { put(b, sinceHtml(sinceYesterday(i))); const r = b.parentElement; if (r?.id === 'changed' && r.firstElementChild !== b) r.prepend(b); }
      else if (b.dataset.deepDigest) { extra(); const legs = (b.dataset.ddLegs || '').split(',').filter(Boolean); put(b, digestHtml(deepDigest({ ...i, inst: b.dataset.deepDigest, name: b.dataset.ddName, legs: legs.length === 2 && legs.every(c => c in i.today) ? legs : null, fv: X.fv, skew: X.skew }), b.dataset.ddName)); }
      else {
        // a currency opened from Today or a tile (window.openCurrency, js/terminal/ccyLineView.js) is the one told; then the reader's own press; then the one that has moved furthest
        const op = globalThis.ccyLine?.pick?.() ?? null; if (op && op !== wasOpen) { wasOpen = op; pick = op; }
        const far = Object.entries(i.today).sort((a, z) => Math.abs(z[1]) - Math.abs(a[1]))[0]?.[0] ?? 'USD';
        const me = pick ?? far, others = EIGHT.filter(c => c !== me && Number.isFinite(i.today?.[c])).sort((a, z) => i.today[z] - i.today[a]).map(c => ccyStory(c, i));
        const mine = ccyStory(me, i), rows = rowsOf(i, [mine, ...others]);
        put(b, ccyStoryHtml(mine, { today: i.today, pairName, others, picture: pushHtml(rows, { pick: me }), own: picOf(me, i, rows) }));
        // the desk run's eight cards open on the same line and picture (panel review, 1 Jan 2027); their text is folded under it
        fillPics(document, rows);
      }
    } catch (e) { console.warn('link story', e); b.dataset.done = '1'; }
  }
  function draw() { if (document.hidden || !hosts().length) return; paint(); loadStory().then(x => { if (x) paint(); }).catch(() => {}); }
  const GO = { yields: ['macro', '#macro/rates'], rates: ['macro', '#macro/policy'], cal: ['cal'], pos: ['pos'] };
  document.addEventListener('click', e => {
    const t = s => e.target.closest?.(s), p = t('[data-ccy-story-pick]'), c = t('[data-lnk-ccy]'), q = t('[data-lnk-pair]'), g = t('[data-lnk-go]');
    // a plain link to another page ("World", "Overview") only changed the address: it opens the tab
    const a = t('[data-lnk] a[href^="#"]'), to0 = a && /^#([a-z]+)$/.exec(a.getAttribute('href'))?.[1], tb = to0 && document.querySelector(`#tabs [data-t="${to0}"]`); if (tb) { e.preventDefault(); tb.click(); return; }
    if (p) { pick = p.dataset.ccyStoryPick; paint(); } else if (c) { pick = c.dataset.lnkCcy; globalThis.openCurrency?.(c.dataset.lnkCcy); setTimeout(draw, 80); } else if (q) globalThis.openPairPage?.(q.dataset.lnkPair);
    else if (g) { const to = GO[g.dataset.lnkGo]; if (to) { document.querySelector(`#tabs [data-t="${to[0]}"]`)?.click(); if (to[1]) location.hash = to[1]; } }
  });
  addEventListener('marketlive', draw); addEventListener('ccystrength', () => { if (!document.hidden && hosts().length) paint(); });
  let tm = null; new MutationObserver(() => { if (tm) return; tm = setTimeout(() => { tm = null; if (hosts().some(b => !b.dataset.done) || (globalThis.ccyLine?.pick?.() ?? null) !== wasOpen) draw(); }, 180); }).observe(document.body, { childList: true, subtree: true });
  globalThis.linkStory = { draw, pics: fillPics, dayWhy: n => { const i = storyInputs(); if (!i) return ''; const h = whyHtml(n, i) || (ccysOf(n).length === 2 ? legHtml(n, i) : ''), d = document.createElement('div'); d.innerHTML = dayWords(h, i.live, i.now).replace(/<span class="muted">[^<]*<\/span>/g, ''); return d.textContent.trim(); }, whyHtml: n => whyHtml(n, OWN[n] ? storyInputs() : null), assetsHtml: () => { const i = storyInputs(); return assetsHtml(i?.live?.markets, i ? newsSay(i)?.rows : null, { monitor: i?.monitor, em: i?.em, day: i?.live?.date ?? null }); } }; draw();
}
