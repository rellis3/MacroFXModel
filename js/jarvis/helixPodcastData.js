// js/jarvis/helixPodcastData.js: what the H.E.L.I.X. PODCAST reads, fetched through an injected getJson (the server passes its own loopback reader; the dry-run CLI passes a
// fetch of the live public site). Only PUBLIC routes are read here, so the laptop's push-auth call and the dry run see exactly the same inputs; the owner-only
// scorecard is read by the caller from R2 and passed in. Every read is settled on its own: a feed that fails becomes null plus an entry in `errors`, never a throw.
// The Trader's Read (js/traderRead.js, the eight questions of HOW_THEY_THINK.md) is computed here from the same chain inputs the Desk Terminal tab loads.
import * as CB from '../terminal/chainBoard.js';
import * as TR from '../traderRead.js';

export const PATHS = {
  news: '/api/desk-news', gpr: '/api/gpr', events: '/api/events', rr: '/api/release-reactions', core: '/api/core/cb-pricing',   // core: the central-bank pricing store (replaced /api/cb-expectations, 2026-12-03)
  cot: '/api/cot-state', rates: '/api/core/rates-read', risk: '/api/core/risk-state', real: '/api/real-yields', funding: '/api/funding-read?spark=0', credit: '/api/credit-board',   // 2026-12-19: the plumbing read and credit with its stress line
  fred: `/api/fredhistory?keys=${CB.CHAIN_FRED_KEYS}`, intl: '/api/intl-yields', extra: '/api/chain-extra', crack: '/api/crack', live: '/api/chain-live?anchor=session',
};
const ok = r => (r && r.ok !== false && !r.error ? r : null);

/** Every input, settled one by one. Returns { raw: { key: payload|null }, errors: [{ key, error }] }. At most `concurrency` reads at a time (light on the server). */
export async function gatherInputs(getJson, { concurrency = 4 } = {}) {
  const jobs = [...Object.entries(PATHS), ...Object.entries(CB.CHAIN_OHLC).map(([k, s]) => [`ohlc:${k}`, `/api/ohlc?symbol=${s}`])];
  const raw = {}, errors = [];
  let i = 0;
  const worker = async () => {
    while (i < jobs.length) {
      const [key, path] = jobs[i++];
      try { raw[key] = await getJson(path); } catch (e) { raw[key] = null; errors.push({ key, error: String(e?.message ?? e).slice(0, 120) }); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  return { raw, errors };
}

/** The Trader's Read from the gathered inputs, as js/terminal/traderReadView.js computes it (pure). null when the chain cannot be built. */
export function traderReadFrom(raw, nowMs) {
  try {
    const ohlc = Object.fromEntries(Object.keys(CB.CHAIN_OHLC).map(k => [k, CB.ohlcAscending(raw[`ohlc:${k}`])]));
    const live = raw.live?.ok ? raw.live : null;
    const inputs = { fred: ok(raw.fred) ?? {}, intl: raw.intl?.series ?? {}, extra: raw.extra?.series ?? {}, crack: Array.isArray(raw.crack?.series) ? raw.crack.series : null, ohlc, live };
    const wins = CB.WINDOWS.filter(w => w !== 'live' || live), vals = {}, links = {};
    for (const w of wins) { try { vals[w] = CB.chainVals(inputs, w); links[w] = CB.chainLinks(inputs, w); } catch { /* one window failing leaves the others */ } }
    const cot = ok(raw.cot), events = eventsOf(raw.events);
    const crowding = cot ? Object.entries(cot.instruments ?? {}).map(([k, v]) => ({ sym: k, state: v.crowd > 0 ? 'crowded long' : v.crowd < 0 ? 'crowded short' : 'mid-range', pct: v.pct })) : null;
    const stories = TR.storyByWindow(links, { events, nowMs, crowding, cotDate: cot?.reportDate ?? null });
    // each link's verdict per window, compact (the weekly look-back checks a link the last episode described: js/jarvis/helixPodcastLookback.js)
    const linkStates = Object.fromEntries(Object.entries(links).map(([w, ls]) => [w, (ls ?? []).map(l => ({ id: l.id, verdict: l.verdict, a: l.a?.text ?? null, b: l.b?.text ?? null }))]));
    const win = stories.byWin[1] ? 1 : stories.byWin.live ? 'live' : stories.byWin[5] ? 5 : stories.byWin[20] ? 20 : null;
    if (win == null) return { win: null, stories, idea: null, linkStates };
    const short = win === 20 ? 5 : win, idea = stories.byWin[win];
    const ft = TR.followThrough(vals[short] ?? {}, short), clocks = TR.twoClocks(vals[short] ?? {}, short, vals[20] ?? {}, 20);
    const crowd = TR.crowdedExposed(cot, vals[short] ?? {}, short), news = TR.newsVsPrice(ok(raw.rr)?.recent ?? [], { nowMs });
    const checks = TR.checklist({ idea, links: links[win] ?? [], ft, clocks, crowd, news, events: raw.events == null ? null : events, nowMs });
    return { win, short, stories, idea, ft, clocks, crowd, news, checks, linkStates };
  } catch (e) { return { win: null, idea: null, error: String(e?.message ?? e).slice(0, 160) }; }
}

/** The ForexFactory week as rows with ms (the /api/events payload is an array or { events }). */
export function eventsOf(ev) {
  const rows = Array.isArray(ev) ? ev : Array.isArray(ev?.events) ? ev.events : [];
  return rows.map(e => ({ ...e, ms: Number.isFinite(+e?.ms) ? +e.ms : Date.parse(String(e?.time ?? e?.date ?? '').replace(' ', 'T') + (/(Z|[+-]\d\d:?\d\d)$/.test(String(e?.time ?? '')) ? '' : 'Z')) })).filter(e => Number.isFinite(e.ms));
}
