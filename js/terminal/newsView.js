/**
 * The news wire (/api/desk-news, js/newsImpact.js) drawn for the Desk Terminal: the News tab's headline list, its
 * filters and top-stories strip, the Pair tab's "Latest news for <market>" card and the Assets tab's one-line latest.
 *
 * A headline's tier is the analyst's read tier when there is one, else the feed's. Its keys are the currencies and
 * assets the read gives an impact for plus the ones the wire tagged it with (touches). A market's keys come from
 * newsImpact.marketKeys: an FX pair answers to its base and quote, an index to EQUITIES, gold to GOLD, WTI/Brent to
 * OIL. The direction a headline implies for a market is the server's own pairs[] entry when there is one (it carries
 * the card stance), else base minus quote from read.impact. Context, never a signal.
 *
 * Pure HTML-string builders, no fetch, no clock (pass `now`). Tested in js/terminal/terminal.test.mjs.
 */
import { marketKeys, stance as cardStance, TITLE_RX, titledImpact, statedMove, pairImpacts, capPairs, isPreview, carriedImpact, otherCcy } from '../newsImpact.js';

import { groupStories, storyCountText } from './newsStories.js';
export const NEWS_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
export const NEWS_ASSETS = ['EQUITIES', 'GOLD', 'OIL'];
export const NEWS_KEYS = [...NEWS_CCYS, ...NEWS_ASSETS];
const KEY_LABEL = { EQUITIES: 'Equities', GOLD: 'Gold', OIL: 'Oil', CRYPTO: 'Crypto' };
export const keyLabel = k => KEY_LABEL[k] ?? k;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { esc as escNews };
/** Only http(s) links leave the page; anything else (javascript:, data:, junk) is dropped. */
export const safeHref = u => { const s = String(u ?? '').trim(); return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : null; };
const link = (h, cls = 'nt-h') => { const u = safeHref(h?.link); return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener">${esc(h.title)}</a>` : `<span class="${cls}">${esc(h?.title)}</span>`; };

export const tierOf = h => { const t = +(h?.read?.tier ?? h?.tier); return t >= 1 && t <= 3 ? t : 3; };
/** Every key the headline bears on: the read's impact keys and the wire's touches. */
export function keysOf(h) { const s = new Set(h?.touches ?? []); for (const k of Object.keys(h?.read?.impact ?? {})) s.add(k); return s; }
/** The keys a market answers to (['EUR','USD'] for EURUSD, ['EQUITIES'] for NQ), or [] when none. */
export const newsKeysFor = inst => marketKeys(String(inst ?? '').toUpperCase()) ?? [];

/** What a headline implies for one market: { dir (-4..4, 0 = none), stance: 'supports'|'against'|null }. */
export function marketDir(h, inst, rating = null) {
  const p = (h?.pairs ?? []).find(x => x.inst === inst);
  if (p && +p.dir) return { dir: +p.dir, stance: p.stance ?? cardStance(rating, +p.dir) };
  const k = newsKeysFor(inst), im = h?.read?.impact ?? {};
  const v = x => (Number.isFinite(+im[x]) ? +im[x] : 0);
  const dir = !k.length ? 0 : k.length === 2 ? v(k[0]) - v(k[1]) : v(k[0]);
  return { dir, stance: dir ? cardStance(rating, dir) : null };
}
/** Does the headline bear on this market? (its pairs[] names it, or it touches one of the market's keys) */
export function touchesMarket(h, inst) {
  if ((h?.pairs ?? []).some(p => p.inst === inst)) return true;
  const ks = keysOf(h);
  return newsKeysFor(inst).some(k => ks.has(k));
}

const newest = items => {
  const seen = new Set();
  return (items ?? []).filter(h => h && h.title && (h.id == null || (!seen.has(h.id) && seen.add(h.id)))).sort((a, b) => (+b.ms || 0) - (+a.ms || 0));
};

// a metal has no key of its own on the wire (only gold does), so a silver or copper call answers to the gold and metals headlines
const METAL_RX = /^(XAG|XAU|SILVER|GOLD|COPPER|XCU|PLAT|XPT|XPD)/i, METAL_WORD = /\b(silver|copper|platinum|palladium|precious metals?|metals)\b/i;
export const sameClass = (h, inst) => (METAL_RX.test(inst) ? keysOf(h).has('GOLD') || METAL_WORD.test(String(h?.title ?? '')) : touchesMarket(h, inst));
/** What an empty "Only headlines on today's book" list says: which markets the calls are on, or that there are none. */
export function bookNote(book, n, name = x => x) {
  const ks = Object.keys(book ?? {}); if (!ks.length) return "No market carries a call today, so there is no book to match headlines to.";
  return `Today's calls: ${ks.map(name).join(', ')}.${ks.some(k => METAL_RX.test(k)) ? ' A metal is matched on gold and metals headlines.' : ''}${n ? '' : ' No headline on the wire at this tier bears on them.'}`;
}
/** The arrows' own record in one line, from /api/desk-news/record: shown beside the arrows so nobody has to open the modal to learn it. */
export function recordLine(r) {
  const o = r?.overall?.m30, p = r?.placebo?.m30; if (!(o?.n >= MIN_REC) || !p) return '';
  const a = Math.round(o.with / o.n * 100), b = Math.round(p.with * 100);
  return `${NEWS_ARROWS ? '' : 'Why no arrows: '}30 minutes on, the market had moved the ${NEWS_ARROWS ? "arrow's" : "direction read's"} way after ${a}% of ${o.n.toLocaleString('en-GB')} headlines${Math.abs(a - b) <= 3 ? `, the same as at unrelated times (${b}%): ${NEWS_ARROWS ? 'the arrows have not told you the direction' : 'it did not tell you the direction, so it is not drawn'}` : ` (${b}% at unrelated times)`}`;
}

/**
 * The News tab's list. tier: 1 | 2 | 3 (= all); keys: any of these (empty = all); onlyBook: only headlines whose read
 * names one of today's live cards (book = { INST: rating }); q: every word must appear in the title, source, read or
 * topic. Newest first.
 */
export function filterNews(items, { tier = 3, keys = [], onlyBook = false, book = {}, q = '' } = {}) {
  const words = String(q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const want = new Set(keys ?? []);
  return newest(items).filter(h => {
    if (tierOf(h) > tier) return false;
    if (want.size && ![...keysOf(h)].some(k => want.has(k)) && !(h.pairs ?? []).some(p => want.has(p.inst))) return false;
    if (onlyBook && !(h.pairs ?? []).some(p => p.stance || p.card || book[p.inst]) && !Object.keys(book ?? {}).some(i => sameClass(h, i))) return false;
    if (words.length) {
      const hay = [h.title, h.source, ...(h.sources ?? []), h.read?.why, h.read?.book, h.topic].join(' ').toLowerCase();
      if (!words.every(w => hay.includes(w))) return false;
    }
    return true;
  });
}

/** Tier-1 headlines from the last `hours` (24: a quiet wire runs 6 h with no tier-1 story), newest first. */
export const topStories = (items, now, { hours = 24, max = 6 } = {}) => newest(items).filter(h => tierOf(h) === 1 && +h.ms >= now - hours * 3600e3).slice(0, max);

/**
 * Does the headline itself name one of the market's keys? The wire's read fans a story out to every pair of a currency it nudges
 * (review 2026-11-27: "Canadian Dollar draws support from BoC rate hike bets" read as USD down, then shown on 15 cards from USDCHF
 * to AUDUSD). A market's own news line keeps only headlines whose title names one of its keys; the wire's own fan-out is cut the same
 * way by tidyHeadline below (newsImpact.titledImpact).
 */
export function namesMarket(h, inst) {
  const keys = newsKeysFor(inst);
  // an index, gold or oil card answers to one asset key: a macro story the read scores on it directly ("US payrolls beat" → equities) stays
  if (keys.length === 1 && +(h?.read?.impact?.[keys[0]] ?? 0)) return true;
  const rx = keys.map(k => TITLE_RX[k]).filter(Boolean);
  return !rx.length || rx.some(r => r.test(String(h?.title ?? '')));
}
// ── the wire made honest (review 2026-11-27) ──
/**
 * One headline as the terminal shows it: the read restricted to the currencies its title names (newsImpact.titledImpact:
 * a rupee story loses its USD read), the markets recomputed from that read against the book (the server's cards, or
 * `book` = { INST: rating }) and capped at the book's markets plus 3, and no 5m / 30m verdict on a preview, forecast or
 * bank-research piece (newsImpact.isPreview). `read.dropped` lists the keys the read gave that the title does not name.
 */
export function tidyHeadline(h, book = null) {
  if (!h || h.tidy) return h;
  const out = { ...h, tidy: true, preview: isPreview(h.title) };
  const im = h.read?.impact;
  if (im && Object.keys(im).length) {
    const cut = titledImpact(im, h.title), { impact: kept, unsaid } = carriedImpact(cut, { title: h.title, why: h.read.why });
    const gone = Object.keys(im).filter(k => !(k in cut) && +im[k]), opposed = gone.filter(k => statedMove(h.title, k) && Math.sign(+im[k]) !== statedMove(h.title, k));
    out.read = { ...h.read, impact: kept, dropped: gone.filter(k => !opposed.includes(k)), opposed, unsaid, otherCcy: otherCcy(h.title) };   // opposed: the read ran against the move the headline itself states
    const bk = book ?? Object.fromEntries((h.pairs ?? []).filter(p => p.card).map(p => [p.inst, p.card]));
    out.pairs = pairImpacts(kept, { book: bk, extra: 3 });
  } else if (h.pairs) out.pairs = capPairs(h.pairs, 3);
  if (out.preview) out.react = null;
  return out;
}
const WORDS = t => new Set(String(t ?? '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').split(' ').filter(w => w.length > 3));
const jaccard = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n / ((a.size + b.size - n) || 1); };
/**
 * Near-identical stories folded into one row: the same lead source within `hours` (4) and titles sharing at least `min`
 * (0.6) of their words. The newest is kept and carries `similar` (the older titles). Newest first.
 */
export function dedupeNews(items, { hours = 4, min = 0.6 } = {}) {
  const kept = [];
  for (const h of newest(items)) {
    const w = WORDS(h.title), src = h.sources?.[0] ?? h.source;
    const twin = kept.find(k => (k.h.sources?.[0] ?? k.h.source) === src && Math.abs(k.h.ms - h.ms) <= hours * 3600e3 && jaccard(k.w, w) >= min);
    if (twin) { twin.h.similar = [...(twin.h.similar ?? []), { title: h.title, ms: h.ms }]; continue; }
    kept.push({ h: { ...h }, w });
  }
  return kept.map(k => k.h);
}

/**
 * The calendar print a headline is about (review 2026-11-27: the same Tokyo CPI, 2.9% against 3.0% expected, was read
 * "soft" at 00:27 and "hot" at 05:46, 08:29 and 10:38). `printed` = /api/calendar-feed printed.rows. A row matches when
 * it printed in the 30 h before the headline (or up to 5 min after its stamp), its country's currency is one the title
 * names, the title names the same kind of release (CPI / inflation, GDP, PMI, jobs, ...), and every place word in the
 * release's name ("Tokyo", "Spanish") is in the title, and the row has both an actual and a consensus (the check needs
 * both). Core prints are preferred when the title says core. A preview never matches. Returns the row or null.
 */
const COUNTRY_CCY = { 'United States': 'USD', US: 'USD', 'Euro Zone': 'EUR', Germany: 'EUR', France: 'EUR', Italy: 'EUR', Spain: 'EUR', 'United Kingdom': 'GBP', UK: 'GBP', Japan: 'JPY', Australia: 'AUD', 'New Zealand': 'NZD', Canada: 'CAD', Switzerland: 'CHF' };
const KINDS = [/\b(cpi|hicp|inflation|consumer prices?)\b/i, /\b(gdp|growth)\b/i, /\bpmi\b/i, /\b(payrolls|nfp|jobs|employment|unemployment|jobless)\b/i, /\bretail sales\b/i, /\bppi\b/i, /\b(wages?|earnings)\b/i];
const PLAIN = new Set(['core', 'cpi', 'hicp', 'gdp', 'pmi', 'ppi', 'inflation', 'consumer', 'price', 'prices', 'index', 'rate', 'change', 'final', 'prelim', 'preliminary', 'flash', 'advance', 'food', 'energy', 'fresh', 'and', 'ex', 'excl', 'excluding', 'the', 'of', 'non', 'farm', 'nonfarm', 'payrolls', 'employment', 'unemployment', 'retail', 'sales', 'trimmed', 'mean', 'annualized', 'growth', 'manufacturing', 'services', 'composite', 'national', 'harmonised', 'harmonized']);
const kindsOf = t => KINDS.map((rx, i) => (rx.test(t) ? i : -1)).filter(i => i >= 0);
export function printFor(h, printed) {
  const title = String(h?.title ?? ''), ms = +h?.ms; if (!title || !Number.isFinite(ms) || !printed?.length || isPreview(title)) return null;   // a preview is about a print still to come
  const tk = kindsOf(title); if (!tk.length) return null;
  const named = new Set(Object.keys(TITLE_RX).filter(k => TITLE_RX[k].test(title))), core = /\bcore\b/i.test(title), low = title.toLowerCase();
  const hits = printed.filter(r => {
    if (!(r?.released ?? true) || !Number.isFinite(+r.ms) || r.ms > ms + 5 * 60e3 || r.ms < ms - 30 * 3600e3) return false;
    if (r.consensus == null || !String(r.raw?.consensus ?? r.consensus).trim() || r.actual == null) return false;   // the check needs actual and consensus
    if (!named.has(COUNTRY_CCY[r.country])) return false;
    const ev = String(r.event ?? ''); if (!kindsOf(ev).some(k => tk.includes(k))) return false;
    const place = ev.toLowerCase().split(/[\s&()]+/).filter(w => w && !PLAIN.has(w) && /^[a-z]{4,}$/.test(w));
    return place.every(w => low.includes(w));
  });
  if (!hits.length) return null;
  const score = r => (/\bcore\b/i.test(r.event) === core ? 1 : 0);
  return hits.sort((a, b) => score(b) - score(a) || b.ms - a.ms)[0];
}
/** The print beside the headline: "print: Tokyo Core CPI 2.9% vs 3.0% expected · below expected". */
export function printChip(r) {
  if (!r) return '';
  const raw = r.raw ?? {}, a = String(raw.actual ?? r.actual ?? '').trim(), c = String(raw.consensus ?? r.consensus ?? '').trim(), pv = String(raw.previous ?? r.previous ?? '').trim();
  if (!a) return '';
  const cmp = Number.isFinite(+r.actual) && r.consensus != null && Number.isFinite(+r.consensus) && c ? (+r.actual > +r.consensus ? 'above expected' : +r.actual < +r.consensus ? 'below expected' : 'in line') : null;
  return `<span class="chip pur" title="The print this headline is about, from the economic calendar feed: check the headline's read against it">print: ${esc(r.event)} ${esc(a)}${c ? ` vs ${esc(c)} expected` : pv ? ` (previous ${esc(pv)})` : ''}${cmp ? ` · ${cmp}` : ''}</span>`;
}

/**
 * The wire's "The book:" note (Overview > News & events). The model writes it, and it can contradict its own arrows
 * (review 2026-11-27: USDJPY up "for card" beside "Against the USDJPY long"; "Against the AUDUSD short: AUD weakness
 * supports the position"; "supports the USD short side" with no USD short in the book). The line shown is computed
 * from the arrows and the cards (newsImpact.stance). The model's note is kept only when every clause in it that says
 * "supports" or "against" (or "benefits", "at risk", ...) names a market whose computed stance agrees and makes no group claim
 * ("JPY-cross shorts"), and it does not call the same print hot and soft.
 */
const SUP_RX = /\b(support|supports|supportive|helps?|backs?|favou?rs?|bolsters?|tailwind|benefits?|positive for|good for)\b/i, AG_RX = /\b(against|hurts?|undermines?|weighs on|headwind|threatens?|at risk|negative for|bad for|pressures?)\b/i;
// a claim about a group ("JPY-cross shorts", "the long USD cards", "the USD short side") cannot be checked market by market
const GROUP_RX = /\b(cross(es)?|cards|side|legs|longs|shorts|positions)\b/i;
/** The analyst calls the same print both hot and soft. */
export const mixedRead = t => /\bhot\b/i.test(String(t ?? '')) && /\bsoft\b/i.test(String(t ?? ''));
export function noteAgrees(note, pairs) {
  const t = String(note ?? ''); if (!t.trim()) return false;
  if (mixedRead(t)) return false;
  const by = Object.fromEntries((pairs ?? []).filter(p => p.stance).map(p => [p.inst, p.stance]));
  for (const cl of t.split(/[.;:]|,\s(?:but|while)\s/)) {
    const sup = SUP_RX.test(cl), ag = AG_RX.test(cl); if (!sup && !ag) continue;
    if (GROUP_RX.test(cl)) return false;
    const up = cl.toUpperCase().replace(/\//g, ''), insts = Object.keys(by).filter(n => up.includes(n));
    if (!insts.length) return false;
    const want = ag && !sup ? 'against' : sup && !ag ? 'supports' : null;
    if (!want || insts.some(n => by[n] !== want)) return false;
  }
  return true;
}
const side = r => (/LONG/.test(String(r ?? '')) ? 'long' : /SHORT/.test(String(r ?? '')) ? 'short' : '');
/** The computed "The book:" line, and the model's note only when it agrees (noteAgrees). '' when no card is touched. */
export function bookNoteHtml(h) {
  const ps = (h?.pairs ?? []).filter(p => p.stance && p.card);
  const grp = st => ps.filter(p => p.stance === st).map(p => `${esc(p.inst)} ${side(p.card)}`).join(', ');
  const sup = grp('supports'), ag = grp('against');
  if (!sup && !ag) return '';
  const note = h.read?.book && noteAgrees(h.read.book, h.pairs) ? ` <span class="muted">· ${esc(h.read.book)}</span>` : '';
  return `<div class="nt-book" style="color:var(--gold);font-size:12.5px" title="Worked out from the arrows and today's cards; the analyst's own note is shown only when it agrees">The book: ${sup ? `supports ${sup}` : ''}${sup && ag ? '; ' : ''}${ag ? `against ${ag}` : ''}${note}</div>`;
}

/** The latest headlines that bear on a market (tier 1-2 by default), newest first, with what each implies for it. */
export function marketNews(items, inst, { n = 3, tier = 2, rating = null } = {}) {
  return newest(items).filter(h => tierOf(h) <= tier && touchesMarket(h, inst) && namesMarket(h, inst)).slice(0, n).map(h => ({ h, ...marketDir(h, inst, rating) }));
}

// ── formatting ──
const LONDON = 'Europe/London';
const dayKey = ms => new Date(ms).toLocaleDateString('en-GB', { timeZone: LONDON });
/** "14:05" today in London, "Wed 14:05" on an earlier day. */
export function whenTxt(ms, now) {
  if (!Number.isFinite(+ms)) return '–';
  const t = new Date(+ms).toLocaleTimeString('en-GB', { timeZone: LONDON, hour: '2-digit', minute: '2-digit' });
  return now != null && dayKey(+ms) !== dayKey(now) ? `${new Date(+ms).toLocaleDateString('en-GB', { timeZone: LONDON, weekday: 'short' })} ${t}` : t;
}
export const arrow = v => { const n = Math.min(2, Math.abs(Math.round(+v))) || 1; return (+v > 0 ? '↑' : '↓').repeat(n); };
const sources = h => { const s = h?.sources?.length ? h.sources : [h?.source].filter(Boolean); return s.length > 3 ? `${s.slice(0, 3).join(', ')} +${s.length - 3}` : s.join(', '); };
const tierChip = t => `<span class="chip ${t === 1 ? 'gold' : ''}" title="tier ${t}: ${t === 1 ? 'market-moving' : t === 2 ? 'relevant' : 'background'}">T${t}</span>`;
/**
 * 2026-12-29: the arrows are the news analyst's READ of which way a headline pushes a currency (a model's read, per headline), and it is not consistent on
 * headlines that report a level or a risk and not an event: "Yen nears intervention threshold" was tagged JPY up (intervention would lift it) and "yen near
 * 5-month low" JPY down (it is weak), two tags for one fact. A headline of that kind (near / approaching a level, a threshold, a warning, something that
 * could or may happen) shows the currency as mentioned, with no arrow; the read stays in the hover. An event headline keeps its arrow.
 */
// Owner, 29 and 30 Dec 2026: headlines carry NO up or down arrows and no "moved with / against" mark (the direction read was right 35% of the time, the same as
// chance). The headlines, the currencies and markets they name and the track record stay. The Today wire follows the same switch (NEWS_ARROWS in desk-terminal.html).
export const NEWS_ARROWS = false;
export const IMPACT_UNSURE = /\b(near|nears|nearing|approach\w*|threshold|interven\w*|could|may|might|warn\w*|eyes|eyeing|risks?|fears?|ahead of|awaits?|braces?|speculat\w*|watch\w*|-(?:month|week|year) (?:low|high))\b/i;
export const impactSure = h => !IMPACT_UNSURE.test(String(h?.title ?? ''));
export function impactChips(h) {
  const im = h?.read?.impact ?? {}, ks = Object.keys(im).filter(k => +im[k]);
  if (ks.length && !NEWS_ARROWS) return ks.map(k => `<span class="chip" title="Named by the headline: ${esc(keyLabel(k))}. No direction is shown: the direction read was right no more often than chance.">${esc(keyLabel(k))}</span>`).join('');
  if (ks.length && !impactSure(h)) return ks.map(k => `<span class="chip" title="This headline reports a level or a risk, not an event, so no direction is shown for ${esc(keyLabel(k))}. The news analyst's read was ${+im[k] > 0 ? 'up' : 'down'}; on headlines like this that read is not reliable.">mentions ${esc(keyLabel(k))}</span>`).join('');
  if (ks.length) return ks.map(k => `<span class="chip ${+im[k] > 0 ? 'up' : 'dn'}" title="The news analyst's read of this headline: it pushes ${esc(keyLabel(k))} ${+im[k] > 0 ? 'up' : 'down'}${Math.abs(+im[k]) >= 2 ? ', strongly' : ''}. A model's read of the words, not a measured move.">${esc(keyLabel(k))} ${arrow(im[k])}</span>`).join('');
  return [...new Set(h?.touches ?? [])].map(k => `<span class="chip" title="touches ${esc(keyLabel(k))}; no read">${esc(keyLabel(k))}</span>`).join('');
}
const STANCE = { supports: ['sup', 'supports your card'], against: ['ag', 'against your card'] };
export function marketChips(h, max = 6) {
  const ps = (h?.pairs ?? []).filter(p => +p.dir).slice().sort((a, b) => (b.stance ? 1 : 0) - (a.stance ? 1 : 0)).slice(0, max);
  if (!ps.length) return '';
  // no arrows and no "supports / against your card" (both come from the direction read): the markets the headline bears on, each one press from its Pair page
  if (!NEWS_ARROWS) return `<div class="nwp nwp-go">${ps.map(p => `<span role="link" tabindex="0" data-nt-pair="${esc(p.inst)}" title="Open ${esc(p.inst)} on the Pair page">${esc(p.inst)} \u203a</span>`).join('')}${h.pairs.length > max ? `<span class="muted" title="${esc(h.pairs.slice(max).map(p => p.inst).join(', '))}">+${h.pairs.length - max} more market${h.pairs.length - max === 1 ? '' : 's'}</span>` : ''}</div>`;
  const more = (h.pairs.length > max) ? `<span class="muted" title="${esc(h.pairs.slice(max).map(p => p.inst).join(', '))}">+${h.pairs.length - max} more market${h.pairs.length - max === 1 ? '' : 's'}</span>` : '';
  return `<div class="nwp">${ps.map(p => `<span class="${STANCE[p.stance]?.[0] ?? ''}">${esc(p.inst)} ${arrow(p.dir)}${STANCE[p.stance] ? ` <b>${STANCE[p.stance][1]}</b>` : ''}</span>`).join('')}${more}</div>`;
}
// neutral chips (2026-12-30): a run of green "moved with the read" looked like a score, beside a record that says the arrows do no better than chance
const RX = { with: ['', 'moved with the read'], against: ['', 'moved against the read'], none: ['', 'no clear move'] };
/** The 5m / 30m reaction, only once it is known. */
/** The reaction record as tables: how often a move followed the read's way, beside the same reads scored at unrelated times. Under MIN_REC no percentage. */
export const MIN_REC = 100;
export function recordHtml(r) {
  const P = r?.placebo ?? null, pct = v => `${Math.round(v * 100)}%`, NA = '–';
  const cells = (c, p) => { const ok = c.n >= MIN_REC; return `<td class="n">${c.n}</td><td class="n">${ok ? pct(c.with / c.n) : NA}</td><td class="n muted">${p ? pct(p.with) : NA}</td><td class="n">${ok ? pct(c.against / c.n) : NA}</td>`; };
  const row = x => `<tr><td>${esc(x.key)}</td>${cells(x.m5, P?.m5)}${cells(x.m30, P?.m30)}</tr>`;
  const head = '<th class="n">count</th><th class="n">its way</th><th class="n">other times</th><th class="n">against</th>';
  const tbl = (title, xs) => `<div class="sec" style="margin-top:12px"><h2 style="font-size:14px">${title}</h2></div><div class="scroll"><table><thead><tr><th></th><th class="n" colspan="4">after 5 minutes</th><th class="n" colspan="4">after 30 minutes</th></tr><tr><th></th>${head}${head}</tr></thead><tbody>${xs.length ? xs.slice(0, 20).map(row).join('') : '<tr><td colspan="9" class="muted">Nothing scored yet.</td></tr>'}</tbody></table></div>`;
  return `<p><span class="chip pur">${esc(r.label)}</span></p><p class="muted">How often the market moved the way the read implied. ${P ? `"Other times" is the same scoring on ${P.reads.toLocaleString('en-GB')} stored reads at the same clock time on days that had nothing to do with them (${P.repeats} repeats, which ran from ${pct(P.withRange[0])} to ${pct(P.withRange[1])}). A rate near it says the headline added nothing we can see.` : ''}</p>${tbl('All headlines', r.overall ? [r.overall] : [])}${tbl('By source', r.bySource ?? [])}${tbl('By topic', r.byTopic ?? [])}<p class="muted">No percentage under ${MIN_REC} headlines. Many headlines land in the same half hour, so the counts overstate how much separate evidence there is, and with this many rows a few will sit away from ${P ? pct(P.m30.with) : 'the rest'} by luck.</p><details><summary class="muted">How it is scored</summary><p class="muted">${esc(r.method)}</p></details>`;
}

export function reactionHtml(h, { arrows = NEWS_ARROWS } = {}) {
  if (!arrows) return '';
  if (h?.preview ?? isPreview(h?.title)) return '<div class="nwr"><span class="chip" title="A preview, forecast or bank-research piece has no event to react to, so no 5m / 30m verdict is scored">preview: no reaction scored</span></div>';
  const r = h?.react; if (!r) return '';
  const one = (k, lab) => (r[k]?.label ? `<span class="chip ${RX[r[k].label]?.[0] ?? ''}" title="mean move ${r[k].units > 0 ? '+' : ''}${esc(r[k].units)} typical ${lab} moves, the way of the read. What happened, not a score: over all headlines these reads have done no better than chance (the arrows' own record on this tab)">${lab}: ${RX[r[k].label]?.[1] ?? esc(r[k].label)}</span>` : '');
  const t = one('m5', '5m') + one('m30', '30m');
  return t ? `<div class="nwr">${t}</div>` : '';
}

// a chip only for a market the headline names, or when no arrow is left at all: a row already carries plenty
const unsaidShown = h => { const u = h?.read?.unsaid ?? []; return Object.keys(h?.read?.impact ?? {}).length ? u.filter(k => TITLE_RX[k]?.test(h.title)) : u; };
const droppedTxt = h => (!NEWS_ARROWS ? '' : h?.read?.dropped?.length ? `<span class="chip" title="The analyst also read ${esc(h.read.dropped.map(keyLabel).join(', '))}, which the headline does not name; that part of the read is left out">no arrow for ${esc(h.read.dropped.map(keyLabel).join(', '))}: the headline does not mention it</span>` : '')
  + (NEWS_ARROWS && h?.read?.opposed?.length ? `<span class="chip" title="The analyst's read for ${esc(h.read.opposed.map(keyLabel).join(', '))} ran against the move the headline itself states, so it is left out">no arrow for ${esc(h.read.opposed.map(keyLabel).join(', '))}: the headline says the opposite</span>` : '')
  + (NEWS_ARROWS && unsaidShown(h).length ? `<span class="chip" title="The analyst gave ${esc(unsaidShown(h).map(keyLabel).join(', '))} a direction that neither the headline nor its own one-line reason supports, so none is drawn">no arrow for ${esc(unsaidShown(h).map(keyLabel).join(', '))}: the headline does not say which way</span>` : '')
  + (h?.read?.otherCcy ? `<span class="chip" title="The headline is about a currency this desk does not follow; any arrow beside it is for the other markets the analyst read into it">about the ${esc(h.read.otherCcy)}, not followed here</span>` : '');
const similarTxt = h => (h?.similar?.length ? `<span class="muted" title="${esc(h.similar.map(x => x.title).join(' | '))}" style="font-size:12px"> · ${h.similar.length} near-identical stor${h.similar.length === 1 ? 'y' : 'ies'} folded in</span>` : '');
/** One headline row. `printed` = the calendar feed's printed rows (a headline about a print we hold shows it). */
export function rowHtml(h, { now, printed = null } = {}) {
  const t = tierOf(h), ch = impactChips(h) + droppedTxt(h) + printChip(printFor(h, printed));
  return `<div class="nt-row${t === 1 ? ' t1' : ''}"><div class="nt-meta"><span class="mono">${esc(whenTxt(h.ms, now))}</span>${tierChip(t)}<span class="nt-src">${esc(sources(h))}</span>${h.priceOff ? '<span class="chip" title="The price in this headline is far from the price now, so it is old or wrong. Today leaves it out.">old price in this headline</span>' : ''}${similarTxt(h)}</div>
${link(h)}${ch ? `<div class="nt-chips">${ch}</div>` : ''}${h.read?.why ? `<div class="muted nt-why">${esc(h.read.why)}${mixedRead(h.read.why) ? ' <span class="chip dn" title="The analyst calls the same print hot and soft; check the print">read contradicts itself</span>' : ''}</div>` : ''}${marketChips(h)}${reactionHtml(h)}</div>`;
}
export function listHtml(items, { now, limit = 120, printed = null } = {}) {
  if (!items?.length) return '<p class="muted" style="margin:8px 0">No headlines match. Try a wider tier or clear the filters.</p>';
  return items.slice(0, limit).map(h => rowHtml(h, { now, printed })).join('') + (items.length > limit ? `<p class="muted">${items.length - limit} older headlines not shown; narrow the filters.</p>` : '');
}
/** Two ready-made views of the wire (nothing to save first): who is speaking for a central bank, and war, sanctions and tariffs. Matched on the words of the title. */
export const PRESETS = {
  cb: { label: 'Central banks', title: 'Headlines that name a central bank, its head or a rate decision', rx: /\b(Fed(?:eral Reserve)?|FOMC|ECB|BoE|Bank of England|BoJ|Bank of Japan|BoC|Bank of Canada|RBA|RBNZ|SNB|Swiss National Bank|PBOC|Powell|Lagarde|Bailey|Ueda|Macklem|Bullock|Schlegel|Waller|Bowman|Jefferson|Barr|Goolsbee|Logan|Kashkari|Daly|Bostic|Schnabel|Lane|Nagel|Mann|Pill|policymakers?|central banks?|(?:rate|policy) (?:decision|meeting)|minutes)\b/i },
  geo: { label: 'Geopolitics', title: 'Headlines about war, strikes, sanctions, tariffs and shipping', rx: /\b(war|wars|strikes?|attacks?|missiles?|military|troops|ceasefire|sanctions?|tariffs?|invasion|hostages?|nuclear|Hormuz|Red Sea|Iran\w*|Israel\w*|Russia\w*|Ukrain\w*|Cuba\w*|Taiwan\w*|Gaza|Houthi\w*|OPEC\+?)\b/i },
};
export const inPreset = (h, key) => !PRESETS[key] || PRESETS[key].rx.test(String(h?.title ?? ''));

/**
 * The list grouped by story (js/terminal/newsStories.js, site review 2026-12-29): one card per story with its count, its first print and its latest headline in full;
 * the rest open underneath. A headline on its own is drawn as before. `open` = the story names the reader has opened (kept across the two-minute refresh).
 */
/** A story opens to its ten newest other headlines; the older ones are one more press away (one story ran about 17,000 px, review 30 Dec 2026). */
export const STORY_CAP = 10, QUIET_MS = 12 * 36e5;
export function storyListHtml(items, { now, limit = 120, printed = null, open = null, board = false, singlesOpen = false } = {}) {
  if (!items?.length) return listHtml(items, { now, limit, printed });
  const entries = groupStories(items, { topics: board }), parts = [], old = [], lone = [], loneHs = []; let shown = 0, left = 0;
  for (const e of entries) {
    if (shown >= limit) { left += e.items.length; continue; }
    shown += e.items.length;
    // the board view: a tier-1 headline of the last day is already open in Top stories above it (31 Dec 2026: the same headlines stood twice), so every lone one goes under one fold
    if (!e.story) { const r = rowHtml(e.latest, { now, printed }); if (!board) parts.push(r); else { lone.push(r); loneHs.push(e.latest); } continue; }
    const rest = e.items.slice(1);
    // a story with nothing new for twelve hours leaves the top of the board: it opens from the line under the cards
    (board && now - +e.lastMs > QUIET_MS ? old : parts).push(`<div class="nt-story" data-story="${esc(e.name)}"><div class="nt-story-h"><span class="chip gold">${e.topic ? 'subject' : 'story'}</span> <b>${esc(e.label)}</b> <span class="muted">${e.count} headlines · first print ${esc(whenTxt(e.firstMs, now))} · latest ${esc(whenTxt(e.lastMs, now))}</span></div>${rowHtml(e.latest, { now, printed })}<details class="nt-story-more"${open?.has?.(e.name) ? ' open' : ''}><summary>the other ${rest.length} headline${rest.length === 1 ? '' : 's'} on this story</summary>${rest.slice(0, STORY_CAP).map(h => rowHtml(h, { now, printed })).join('')}${rest.length > STORY_CAP ? `<details class="nt-story-rest"><summary>show the ${rest.length - STORY_CAP} older headlines on this story</summary>${rest.slice(STORY_CAP).map(h => rowHtml(h, { now, printed })).join('')}</details>` : ''}</details></div>`);
  }
  const more = left ? `<p class="muted">${left} older headlines not shown; narrow the filters.</p>` : '';
  if (!board) return parts.join('') + more;
  const folded = lone, nw = loneHs[0], quiet = old.length ? `<details class="nt-singles" data-fold="nt-quiet"><summary><b>${old.length} older stor${old.length === 1 ? 'y' : 'ies'}</b> <span class="muted">nothing new for twelve hours</span></summary>${old.join('')}</details>` : '';
  return `${parts.length ? `<div class="nt-board">${parts.join('')}</div>` : ''}${quiet}${folded.length ? `<details class="nt-singles" data-fold="nt-singles"${singlesOpen ? ' open' : ''}><summary><b>${folded.length} headline${folded.length === 1 ? '' : 's'} on ${folded.length === 1 ? 'its' : 'their'} own</b> <span class="muted">newest ${esc(whenTxt(nw.ms, now))}: ${esc(nw.title)}</span></summary>${folded.join('')}</details>` : ''}${more}`;
}
export { groupStories, storyCountText };
const RANK_OF = [['COPPER', 'Copper'], ['BRENT', 'Oil (Brent)'], ['GOLD', 'Gold'], ['SPX500', 'US shares'], ['UK100', 'UK shares'], ['NATGAS', 'Natural gas'], ['BTCUSD', 'Bitcoin'], ['EURUSD', 'Euro/dollar'], ['GBPUSD', 'Pound/dollar'], ['USDJPY', 'Dollar/yen'], ['USDCHF', 'Dollar/franc'], ['AUDUSD', 'Aussie/dollar'], ['NZDUSD', 'Kiwi/dollar'], ['USDCAD', 'Dollar/loonie']];
/** The day's moves ranked, each against that market's own normal day (the live layer's nowU), so copper and the euro can stand in one list. day: the word for the day the prices are from. */
export function rankHtml(live, day = 'today', n = 5) {
  const xs = RANK_OF.map(([k, name]) => ({ name, u: live?.markets?.[k]?.nowU, pct: live?.markets?.[k]?.chgPct })).filter(x => Number.isFinite(x.u) && Number.isFinite(x.pct)).sort((a, b) => Math.abs(b.u) - Math.abs(a.u)).slice(0, n); if (xs.length < 3) return '';
  const max = Math.max(...xs.map(x => Math.abs(x.u)), 1);
  return `<div class="nt-rank"><span class="lbl">What moved most ${esc(day)}, against the size forecast for that market that day</span>${xs.map(x => `<div class="nt-rk"><span>${esc(x.name)}</span><b class="mono ${x.pct > 0 ? 'up' : 'dn'}">${x.pct > 0 ? '+' : '\u2212'}${Math.abs(x.pct).toFixed(x.pct > -1 && x.pct < 1 ? 2 : 1)}%</b><i><u class="${x.pct > 0 ? 'up' : 'dn'}" style="width:${Math.max(2, Math.abs(x.u) / max * 100).toFixed(0)}%"></u></i><small class="muted">${Math.abs(x.u) < 0.1 ? 'hardly moved' : `${Math.abs(x.u) >= 3 ? Math.round(Math.abs(x.u)) : Math.abs(x.u).toFixed(1)} times`}</small></div>`).join('')}<style>.nt-rank{margin:4px 0 14px;max-width:640px}.nt-rk{display:grid;grid-template-columns:110px 62px minmax(0,1fr) 84px;gap:8px;align-items:center;font-size:12.5px;margin-top:5px}.nt-rk b{text-align:right}.nt-rk i{display:block;height:8px;border-radius:4px;background:var(--line)}.nt-rk u{display:block;height:100%;border-radius:4px;background:var(--up)}.nt-rk u.dn{background:var(--dn)}</style></div>`;
}
export const TOP_CAP = 8;
/** day = { from, name }: while the markets are shut, the last trading day, so its big headlines do not drop off the top before trading starts again (panel review, 1 Jan 2027). */
export function topStripHtml(items, now, day = null) {
  const hours = day?.from ? Math.max(24, (now - day.from) / 36e5) : 24, xs = topStories(items, now, { hours }), span = hours > 24 ? `since ${day.name}` : 'last 24 h';
  if (!xs.length) return `<div class="nt-top muted">No tier-1 headlines ${hours > 24 ? `since ${esc(day.name)}` : 'in the last 24 hours'}.</div>`;
  // the lead of the News tab (site map 2.18, 30 Dec 2026): open, first, one line a headline; it was a fold at the foot
  const row = h => `<div class="nt-topi"><span class="mono muted">${esc(whenTxt(h.ms, now))}</span> ${link(h, 'nt-toph')} <span class="nt-topc">${impactChips(h)}</span></div>`;
  return `<div class="nt-top nt-lead"><div class="nt-lead-h"><span class="lbl">Top stories · tier 1, ${esc(span)}</span> <span class="muted">${xs.length} headline${xs.length === 1 ? '' : 's'} rated market-moving, newest first · newest ${esc(whenTxt(xs[0].ms, now))}</span></div>${xs.slice(0, TOP_CAP).map(row).join('')}${xs.length > TOP_CAP ? `<details class="nt-top-rest" data-fold="nt-top-rest"><summary>show the ${xs.length - TOP_CAP} earlier top headlines</summary>${xs.slice(TOP_CAP).map(row).join('')}</details>` : ''}</div>`;
}
/** The filter bar. state = { tier, keys, market, onlyBook, q } */
export function filtersHtml(st = {}) {
  const keys = new Set(st.keys ?? []);
  const tb = (v, l) => `<button type="button" data-nt-tier="${v}" aria-pressed="${(st.tier ?? 2) === v}">${l}</button>`;
  const kb = k => `<button type="button" data-nt-key="${k}" aria-pressed="${keys.has(k)}">${esc(keyLabel(k))}</button>`;
  const pb = k => `<button type="button" data-nt-preset="${k}" aria-pressed="${st.preset === k}" title="${esc(PRESETS[k].title)}">${esc(PRESETS[k].label)}</button>`;
  return `<div class="nt-frow"><div class="filters nt-f"><span class="lbl">Tier</span>${tb(1, '1')}${tb(2, '1-2')}${tb(3, 'All')}</div><div class="filters nt-f"><span class="lbl">Quick view</span>${pb('cb')}${pb('geo')}</div>
<div class="filters nt-f"><button type="button" data-nt-key="" aria-pressed="${!keys.size}">All</button>${NEWS_KEYS.map(kb).join('')}${st.market ? `<span class="chip pur" title="filtered to this market's currencies">${esc(st.market)} <button type="button" data-nt-clear aria-label="Clear market filter" style="all:unset;cursor:pointer">✕</button></span>` : ''}</div></div>
<div class="nt-f2"><label class="nt-book"><input type="checkbox" data-nt-book${st.onlyBook ? ' checked' : ''}> Only headlines on today's book</label><input type="search" data-nt-q placeholder="Search headlines" value="${esc(st.q ?? '')}" aria-label="Search headlines">${NEWS_ARROWS ? `<span class="chip nt-ctx" title="The arrows are the news analyst's reading of the first move a headline implies. The Evidence Book holds no validated headline-direction rule (the bad-versus-good surprise test, news-asymmetry, is null), so they describe what the wire says. They are not a signal.">arrows: context only</span>` : `<span class="chip nt-ctx" title="A chip names a currency or market the headline is about. The up and down arrows were taken off on 30 Dec 2026: on this wire's own record they were right as often as chance. Track record keeps counting.">no direction shown</span>`}</div>${st.record ? `<p class="muted" style="margin:4px 0 0;font-size:12.5px">${esc(st.record)}. <a href="#" data-nt-rec>Full record</a></p>` : ''}`;
}

/** The Pair tab's card: the 3 latest headlines that bear on this market. */
export function pairCard(items, inst, { rating = null, now, name = inst } = {}) {
  const head = `<div class="ch"><span class="lbl">Latest news for ${esc(name)}</span></div>`;
  if (!newsKeysFor(inst).length && !(items ?? []).some(h => (h.pairs ?? []).some(p => p.inst === inst))) return `${head}<p class="muted">The news wire has no read key for this market (it reads currencies, equities, gold and oil).</p>`;
  const xs = marketNews(items, inst, { n: 3, rating });
  // Owner, 29 and 30 Dec 2026: no up or down arrows and no "supports / against your card" mark here either (the same decision as the News tab and Today's wire):
  // the headline stays, with the currencies and markets it names. The arrow version below is kept behind the one switch.
  if (!NEWS_ARROWS) {
    const plain = xs.map(({ h }) => `<div class="nt-prow"><div class="nt-meta"><span class="mono">${esc(whenTxt(h.ms, now))}</span>${tierChip(tierOf(h))}<span class="nt-src">${esc(sources(h))}</span></div>${link(h)}
<div class="nt-chips">${impactChips(h) || '<span class="chip">names no currency of this market</span>'}</div></div>`).join('');
    return `${head}${plain || '<p class="muted">No tier-1/2 headlines for this market in the last 72 hours.</p>'}
<p style="margin:8px 0 0"><a href="#" data-news-more="${esc(inst)}">More news →</a></p><p class="muted" style="font-size:12px">Times are London; a weekday in front means an earlier day. A chip names a currency or market the headline is about. No direction is shown: on this wire's own record the direction read was right about as often as chance. T1 = moves markets, T2 = relevant. Context, never a signal.</p>`;
  }
  const rows = xs.map(({ h, dir, stance }) => `<div class="nt-prow"><div class="nt-meta"><span class="mono">${esc(whenTxt(h.ms, now))}</span>${tierChip(tierOf(h))}<span class="nt-src">${esc(sources(h))}</span></div>${link(h)}
<div class="nt-chips">${dir ? `<span class="chip ${dir > 0 ? 'up' : 'dn'}">${esc(inst)} ${arrow(dir)}</span>` : '<span class="chip">no read for this market</span>'}${STANCE[stance] ? `<span class="chip ${stance === 'supports' ? 'gold' : 'dn'}">${STANCE[stance][1]}</span>` : ''}</div></div>`).join('');
  return `${head}${rows || '<p class="muted">No tier-1/2 headlines for this market in the last 72 hours.</p>'}
<p style="margin:8px 0 0"><a href="#" data-news-more="${esc(inst)}">More news →</a></p><p class="muted" style="font-size:12px">Times are London; a weekday in front means an earlier day. Arrow = the mark the site's news reader (a language model) gave the headline for this market. It is a guess at the first move, not what price did: it can disagree with the headline's own words, and two headlines can point opposite ways. T1 = moves markets, T2 = relevant. Context, never a signal.</p>`;
}

/**
 * The Assets-tab card's news line (owner 2026-11-10: "make the news line say what it means for this market"): the
 * latest tier-1/2 headline on this market, led by its read: which of the market's keys it moves (USD ↑), what that
 * means for the market (USDCAD ↑), and whether that supports or goes against today's card. The headline title follows;
 * the analyst's one-line why is the tooltip.
 */
export function latestLine(items, inst, rating = null, nowU = null, now = Date.now()) {
  // One euro headline was the news on twelve cards (review 2026-12-29). A currency pair takes the newest headline whose read moves its own non-dollar leg when
  // there is one from the 12 hours before its newest; otherwise its newest stays, and the read below names the currency it comes through.
  const list = marketNews((items ?? []).filter(h => !h?.priceOff), inst, { n: 12, rating }), own = newsKeysFor(inst).filter(k => k !== 'USD'), isFx = newsKeysFor(inst).length === 2;
  const x = (isFx ? list.find(e => own.some(k => +(e.h?.read?.impact ?? {})[k]) && !(+list[0].h.ms - +e.h.ms > 12 * 3600e3)) : null) ?? list[0];
  if (!x) return '';
  const im = x.h?.read?.impact ?? {}, keys = newsKeysFor(inst).filter(k => Number.isFinite(+im[k]) && +im[k] !== 0);
  // Owner, 29 and 30 Dec 2026: no arrows and no "supports / against your card" on a headline. The card's news line keeps the newest headline that bears on this
  // market and says which of the market's own currencies or keys it names; it gives no direction and is not set against the call.
  if (!NEWS_ARROWS) return `<div class="nt-latest" title="${esc(x.h.title)}"><span class="muted" title="The newest tier 1 or 2 headline that bears on this market. No direction is shown: on the wire's own record the direction read was right about as often as chance.">${Number.isFinite(+x.h.ms) ? `latest headline, ${esc(whenTxt(+x.h.ms, now))}` : 'latest headline'}${keys.length ? `, names ${esc(keys.map(keyLabel).join(' and '))}` : ''}:</span><div class="nt-latest-h">${esc(x.h.title)}</div></div>`;
  const drv = keys.map(k => `${keyLabel(k)} ${arrow(+im[k])}`).join(', ');
  const live = /LONG|SHORT/.test(String(rating ?? ''));
  // judged against the card on screen, not the book the wire saw when it read the headline (the card can change in the day)
  x.stance = rating != null ? cardStance(rating, x.dir) : x.stance;
  const meaning = x.dir
    ? `${drv ? `${esc(drv)} → ` : ''}<b class="${x.dir > 0 ? 'up' : 'dn'}">${esc(inst)} ${arrow(x.dir)}</b> · ${STANCE[x.stance] ? `<span class="${x.stance === 'supports' ? 'up' : 'dn'}">${STANCE[x.stance][1]}</span>` : live ? 'no read against the card' : 'card is flat'}${Number.isFinite(nowU) && Math.abs(nowU) >= 0.25 && nowU * x.dir < 0 ? ' · <span class="gold" title="The arrow is what the headline implies for a first move. Price since 00:00 London has gone the other way.">price has gone the other way today</span>' : ''}`
    : '<span class="muted">no read for this market</span>';
  const tip = [x.h.title, x.h?.read?.why].filter(Boolean).join(' · ');
  return `<div class="nt-latest" title="${esc(tip)}"><span class="muted" title="What the news reader takes this ONE headline to imply, not what price has done. Another headline, on this market or another, can be read as the opposite at the same time: the News tab lists them all with their times.">${Number.isFinite(+x.h.ms) ? `the ${esc(whenTxt(+x.h.ms, now))} headline implies:` : 'this headline implies:'}</span> ${meaning}<div class="nt-latest-h">${esc(x.h.title)}</div></div>`;
}
