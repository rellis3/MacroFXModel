/**
 * Releases board (Desk Terminal, Macro tab): the pure shaping. No fetch, no DOM; `now` is passed in.
 *
 *   buildReleasesBoard({ events, cot, reactions, eventDay, now })   what /api/releases-board serves
 *   describeReleases(rb)                                            the rule-built sentence
 *
 * What it joins, from feeds that were only in the analysts' pack: the week's high-impact releases (the one calendar, /api/core/event-calendar) against the leveraged-fund
 * position in that currency (/api/cot-extremes, read through js/atlasPosition.js crowding(), long-the-currency terms), the Event Book's typical
 * 30-minute move for the release (js/eventImpactMap.js: SIZE is what this desk has shown is learnable), the Release Reaction layer's measured
 * reactions to the last releases and how each volatility regime has run (/api/release-reactions), and the front-end rate legs
 * (/api/event-day).
 *
 * Wording rules, from the Evidence Book: positioning-into-release-direction passed as registered (price drifted slightly against a crowded book,
 * +0.06 ATR) but the prereg itself calls it a hypothesis awaiting held-out years, and positioning-into-release-range is NULL (a crowded book does
 * not make the day wider). So the board says who is positioned and which side would have to act on a surprise; it does not say which way price goes.
 */
import { crowding } from './atlasPosition.js';
import { FLIPPED } from './cotState.js';
import { eventImpactFor } from './eventImpactMap.js';
import { COUNTRY_INSTRUMENTS } from './releaseScorecard.js';
import { plausibleActual } from './surpriseReader.js';

const fin = v => v != null && Number.isFinite(+v);
const HOUR = 3600e3, DAY = 864e5;
const CCY = { US: 'USD', EU: 'EUR', DE: 'EUR', FR: 'EUR', GB: 'GBP', JP: 'JPY', AU: 'AUD', NZ: 'NZD', CA: 'CAD', CH: 'CHF' };
const CCY_ORDER = ['EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD'];
/** The prereg's crowding rule for this question: share-of-OI percentile >= 80 (long) or <= 20 (short). */
export const CROWD_HI = 80, CROWD_LO = 20;
/** THE SITE'S WORD "crowded" (2026-12-29, one rule and one word): past the 10th or 90th percentile with the position on that side, the rule of the Today
 *  tile and the Trader's read. A book past the registered study's 20th / 80th but inside the 10th / 90th is "leaning", not crowded: this panel read "crowded
 *  short EUR, GBP, CHF (17th percentile)" beside "2 crowded" on Today. `crowded` (the study's rule) is kept as the field the finding is about; `word` is what a reader sees. */
export const SITE_CROWD_HI = 90, SITE_CROWD_LO = 10;
export const crowdWord = p => (!p?.side ? null : (p.side === 'long' ? p.pct >= SITE_CROWD_HI : p.pct <= SITE_CROWD_LO) ? 'crowded' : 'leaning');

/** The leveraged-fund position per currency, in "long the currency" terms (the JPY / CAD / CHF futures rows are quoted the other way round).
    Crowded needs the percentile AND the sign to agree: a net long at the 10th percentile is a trimmed book, not a crowded short (the prereg's rule). */
export function positions(cot) {
  const rows = crowding(cot ?? {}).filter(r => CCY_ORDER.includes(r.sym));
  return CCY_ORDER.map(c => rows.find(r => r.sym === c)).filter(Boolean).map(r => {
    const flip = FLIPPED.has(r.sym), pct = Math.round(flip ? 100 - r.pct : r.pct), net = fin(r.share) ? (flip ? -r.share : r.share) : (fin(r.net) ? (flip ? -r.net : r.net) : null);
    const side = net == null ? null : pct >= CROWD_HI && net > 0 ? 'long' : pct <= CROWD_LO && net < 0 ? 'short' : null;
    return { ccy: r.sym, pct, side, crowded: side != null, state: r.ccyState ?? r.state, netSign: net == null ? null : Math.sign(net) };
  });
}

/** How far ahead the board looks. The one calendar reaches five weeks; ten days always holds the next week's data, also on the days when the week file ends on a Friday
 *  (2026-12-30: "1 high-impact release in the next seven days" while the calendar had ISM on Monday and payrolls nine days out). */
export const AHEAD_DAYS = 10;
/** Group same-minute same-country prints into one release; keep high impact within the window. */
export function upcoming(events, now, { back = 12 * HOUR, ahead = AHEAD_DAYS * DAY } = {}) {
  const by = new Map();
  for (const e of events ?? []) {
    if (!e?.ms || String(e.impact ?? '').toLowerCase() !== 'high' || e.ms < now - back || e.ms > now + ahead) continue;
    const k = `${e.country}|${e.ms}`;
    if (!by.has(k)) by.set(k, { country: e.country, ccy: CCY[e.country] ?? null, ms: e.ms, prints: [], ...(e.certainty === 'expected' ? { about: true, marginDays: e.marginDays ?? null } : {}) });
    by.get(k).prints.push({ event: e.event, estimate: e.estimate ?? null, prev: e.prev ?? null, actual: e.actual ?? null });
  }
  return [...by.values()].sort((a, b) => a.ms - b.ms);
}

/** A reaction row that may be shown as "what the release did": not held back by the live reader (`rejected`, a held-back surprise), and with an
    actual that is plausible for the release (Canada's y/y CPI logged as the m/m print, 2.5% vs 0.3%, z +10, before the 2026-11-27 matcher fix). */
export function countable(x) {
  if (!x || x.rejected || x.surprise?.heldBack || x.surprise?.ok === false) return false;
  const a = x.surprise?.actual, e = x.surprise?.estimate;
  if (a == null || e == null) return true;
  if (typeof a !== 'string' || typeof e !== 'string') return true;   // the study backfill carries bare numbers from its own clean archive
  return plausibleActual({ estimate: e, prev: null }, a);
}

/** The release's own pair first, then the two it is usually read with (2 Jan 2027: the list held only EUR/USD, USD/JPY, gold and the US indices, so a Canadian release was told by gold). */
const HOME_PAIR = { US: ['eurusd', 'usdjpy'], EU: ['eurusd'], DE: ['eurusd'], GB: ['gbpusd'], JP: ['usdjpy'], AU: ['audusd'], NZ: ['nzdusd'], CA: ['usdcad'], CH: ['usdchf'] }, BESIDE = ['eurusd', 'usdjpy', 'gold', 'nq', 'es'];
export const homeFirst = (country, markets) => { const ids = [...new Set([...(HOME_PAIR[country] ?? []), ...BESIDE])]; return ids.map(id => (markets ?? []).find(m => m.id === id && fin(m.m30))).filter(Boolean).slice(0, 3); };
export function buildReleasesBoard({ events = [], cot = null, reactions = null, eventDay = null, now = Date.now() } = {}) {
  const pos = positions(cot), byCcy = Object.fromEntries(pos.map(p => [p.ccy, p]));
  const rel = upcoming(events, now).map(r => {
    const p = byCcy[r.ccy] ?? null, first = r.prints[0], imp = eventImpactFor(r.country, first.event);
    const main = COUNTRY_INSTRUMENTS[r.country]?.[0] ?? null;
    return { ...r, done: r.ms <= now, pos: p ? { pct: p.pct, side: p.side, crowded: p.crowded, state: p.state } : null,
      typical: imp ? { label: imp.label ?? null, spike: fin(imp.medSpike) ? imp.medSpike : null, events: imp.events ?? null, main, mainSpike: main ? (imp.instruments?.[main]?.spike ?? null) : null, mainN: main ? (imp.instruments?.[main]?.n ?? null) : null } : null };
  });
  // one row per release moment (same country, same minute): the prints share the market reaction, so the names are joined
  const seen = new Map();
  // a release moment with one held-back or implausible read is dropped whole: the reader matched that moment's rows on the same faulty pass
  // (Canada 2026-11-16: CPI m/m 2.5% and median / trimmed CPI 3.1%, all wrong rows on the feed)
  const all = [...(reactions?.live ?? []), ...(reactions?.recent ?? [])].filter(x => x?.surprise && x.ms);
  const bad = new Set(all.filter(x => !countable(x)).map(x => `${x.country}|${x.ms}`));
  for (const x of all.filter(x => !bad.has(`${x.country}|${x.ms}`)).sort((a, b) => b.ms - a.ms)) {
    const k = `${x.country}|${x.ms}`; if (!seen.has(k)) seen.set(k, { ...x, _names: [x.event] }); else if (!seen.get(k)._names.includes(x.event)) seen.get(k)._names.push(x.event);
  }
  const rec = [...seen.values()].slice(0, 6).map(x => ({
    ms: x.ms, country: x.country, event: x._names.slice(0, 3).join(' · '), family: x.family ?? null, actual: x.surprise.actual ?? null, estimate: x.surprise.estimate ?? null, direction: x.surprise.direction ?? null, z: fin(x.zCore) ? Math.round(x.zCore * 100) / 100 : null,
    size: x.surprise.size ?? null, tone: x.regime?.tone ?? null, source: x.source,
    markets: homeFirst(x.country, x.markets).map(m => ({ id: m.id, label: m.label, m30: m.m30, unit: m.unit ?? '%', label30: m.label30 ?? null, m240: fin(m.m240) ? m.m240 : null, label240: m.label240 ?? null })) }));
  const regimes = ['calm', 'normal', 'stressed'].map(rg => { const s = (reactions?.summary ?? []).find(x => x.family === 'ALL' && x.regime === rg); if (!s) return null;
    return { regime: rg, n: s.n, m30: { n: s.m30?.n ?? 0, nClear: s.m30?.nClear ?? 0, nDirectional: s.m30?.nDirectional ?? null, labels: s.m30?.labels ?? {}, asExpected: s.m30?.expected ?? null } }; }).filter(Boolean);
  const fe = eventDay?.frontEnds?.rows?.length ? { asOf: eventDay.frontEnds.asOf ?? null, stale: !!eventDay.frontEnds.stale, rows: eventDay.frontEnds.rows.map(r => { const k = r.unit === 'bp' ? 10 : 100; return { label: r.label, area: r.area, unit: r.unit, session: r.session ?? null, asOf: r.asOf ?? null, stale: !!r.stale, d1: fin(r.d1) ? Math.round(r.d1 * k) / k : null, d5: fin(r.d5) ? Math.round(r.d5 * k) / k : null }; }) } : null;
  if (!pos.length && !rel.length && !rec.length) return { ok: false, error: 'no calendar, positioning or reaction feed has landed yet' };
  return { ok: true, builtAt: new Date(now).toISOString(), now, positions: pos, releases: rel, recent: rec, regimes, studyN: reactions?.studyN ?? null, frontEnds: fe, cotDate: cot?.reportDate ?? null };
}

export const ord = n => { const k = Math.abs(n) % 100, j = k % 10; return `${n}${k >= 11 && k <= 13 ? 'th' : j === 1 ? 'st' : j === 2 ? 'nd' : j === 3 ? 'rd' : 'th'}`; };
// the date as well as the weekday (2026-12-29: "What the last releases did" listed "Wed 13:30" three times, for three different weeks)
const fmtT = ms => new Date(ms).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export { fmtT as londonTime };

/** One paragraph by rule: how many releases are ahead, which currencies are crowded, and what the finding does and does not say. */
export function describeReleases(rb) {
  if (!rb?.ok) return null;
  const p = [], ahead = rb.releases.filter(r => !r.done);
  p.push(ahead.length ? `${ahead.length} high-impact release${ahead.length === 1 ? '' : 's'} on the calendar in the next ten days` : 'No high-impact release is on the calendar yet for the next ten days');
  const crowded = rb.positions.filter(x => x.crowded), hard = crowded.filter(x => crowdWord(x) === 'crowded'), lean = crowded.filter(x => crowdWord(x) === 'leaning');
  const list = xs => xs.map(c => `${c.side} ${c.ccy} (${ord(c.pct)} percentile)`).join(', ');
  if (hard.length || lean.length) p.push(`leveraged funds are ${hard.length ? `crowded ${list(hard)}` : ''}${hard.length && lean.length ? ', and ' : ''}${lean.length ? `leaning ${list(lean)}: past the ${CROWD_LO}th or ${CROWD_HI}th percentile, the registered study's line, but not past the ${SITE_CROWD_LO}th or ${SITE_CROWD_HI}th the site calls crowded` : ''}`);
  if (!crowded.length && rb.positions.length) p.push('no currency is crowded or leaning either way among the seven');
  let out = `${p.join('; ')}.`;
  const hit = ahead.filter(r => r.pos?.crowded);
  if (hit.length) out += ` ${hit.map(r => `${r.ccy} is ${crowdWord(r.pos) ?? 'leaning'} ${r.pos.side} into ${r.prints[0].event}`).slice(0, 3).join('; ')}: that is the side that would have to act on a surprise against it.`;
  return out;
}
