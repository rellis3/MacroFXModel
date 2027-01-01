/**
 * "The read" — the top of the Desk Terminal's Options tab (owner, 2026-12-18: OI Lab v2 "feels a little clunky ...
 * structure the data with the desk terminal template").
 *
 * OI Lab v2 already answers six questions in order (oi-dashboard-v2.html, card 06: how far can price go · which levels
 * will be reached · are dealers long or short gamma · is the market calmer or more nervous · is positioning building ·
 * what changed overnight). The terminal had the panels but not the read. This is that read: six cards, each the answer,
 * each a door to the panel underneath.
 *
 * ── Why every card carries a verdict ────────────────────────────────────────────────────────────────────────────────
 * Five of the six are DESCRIPTIVE readings of the option book. Only the gamma one has a tested claim behind it, and that
 * claim is narrower than the desk's folk version. From the Evidence Book (js/deskEvidence.js):
 *
 *   gex-range     (NQ, UNDERPOWERED) and gex-range-es (SPX500, VALIDATED). Both are RANGE statements and both say:
 *                 "Report GEX as a RANGE statement and never as a direction"; "long gamma is the informative state and
 *                 the honest sentence is 'quieter than a vol-matched baseline'"; short gamma is roughly ordinary
 *                 movement, so "amplifying" and "breakout risk" OVERSTATE it; and "Say nothing from GEX on FX -- it was
 *                 tested there and does not carry". The directional layer beside it (G3 wall magnet) was FALSIFIED at
 *                 48.8% out-of-sample. So (2026-12-23): every market shows the one gamma STATE (js/gammaState.js, a position,
 *                 with its price and times), only the S&P 500 quotes the tested range statement, and no card implies an effect.
 *   oi-profile-lines-s1, oi-profile-gold-history-g1, oi-wall-touch-eur (NULL / not replicated): the option lines are not
 *                 touched or respected more than shifted placebo lines beside them. So the walls card is a map of where
 *                 the book sits, never a probability, and it says so.
 *   positioning-flow-rr (UNDERPOWERED): "RR stays vol / skew information, not a direction lean ... never a card line."
 *                 So the skew card reports which side is dearer and stops there.
 *
 * The sixth question OI Lab v2 asks — what changed overnight — needs the previous capture, which the tab does not hold.
 * Rather than fake a delta from one snapshot, the sixth card reports the skew, and the comment above says why.
 *
 * Pure: no DOM, no fetch, no storage. Tested in js/terminal/optionsRead.test.mjs.
 */

import { gammaLine, gammaShort, gammaSwitch, gammaMoved, gammaTimes, gammaEvidenceOf, DEALER_ASSUMPTION } from '../gammaWords.js';
import { isIndex } from './optionsGroups.js';
import { rrSite, rrSide, mainNow, levelsOf } from '../optionLevels.js';

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Decimals for a price, the same rule as the live gamma panel (js/terminal/gammaLivePanel.js dpFor). */
export const dp = p => (!fin(p) ? 2 : Math.abs(p) >= 1000 ? 1 : Math.abs(p) >= 100 ? 2 : Math.abs(p) < 10 ? 4 : 2);
export const px = p => (fin(p) ? (+p).toFixed(dp(p)) : '–');
/** Signed percent, one decimal. */
const pc = v => (!fin(v) ? '–' : Math.abs(v) < 0.005 ? 'at the price' : `${v > 0 ? '+' : ''}${v.toFixed(2)}%`);

/** The tags a card can carry. `tone` drives the colour only; `why` is the sentence shown on hover. */
export const TAGS = {
  validated: { label: 'Tested', tone: 'up' },
  underpowered: { label: 'Too little data to tell', tone: 'gold' },
  null: { label: 'Tested: no better than chance', tone: 'dn' },
  descriptive: { label: 'A description', tone: 'flat' },
  noeffect: { label: 'No effect found', tone: 'flat' },
  na: { label: 'Untested here', tone: 'flat' },
};

/** The gamma card's tag for a market, from the one evidence list (js/gammaWords.js). */
export function gammaVerdict(id) {
  const e = gammaEvidenceOf(id);
  return { tag: { validated: 'validated', underpowered: 'underpowered', null: 'noeffect' }[e.verdict] ?? 'na', why: `${e.line} ${DEALER_ASSUMPTION}` };
}

/** One card. value may be null, in which case the card says what is missing instead. */
const card = (n, q, value, words, tag, why, goto) => ({ n, q, value, words, tag, why, goto });

/**
 * The six cards for one market.
 * e      a stored OI entry (the /api/core/oi shape: spot, expectedMove, callWall, putWall, gexFlip, maxPain, regime,
 *        pcRatio, atmIV, riskReversal, termShape, totalCallOI, totalPutOI)
 * id     the terminal's market id, used only to decide what may be said about gamma
 */
export function readCards(e0, { id = null, skew = null, now = Date.now() } = {}) {
  // the main expiry as it stands now: days from today, and no walls or implied move from it once it has stopped trading (js/optionLevels.js mainNow)
  const mn = mainNow(e0, now), e = e0 && mn.expiry ? { ...e0, dte: mn.dte, ...(mn.over ? { expectedMove: null, callWall: null, putWall: null, maxPain: null } : {}) } : e0;
  const over = mn.over ? `The main expiry${e?.expiry ? ` ${e.expiry}` : ''} stopped trading on ${new Date(`${mn.expiry}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}: the next captured book brings a new one.` : null;
  const spot = fin(e?.spot) ? e.spot : null;
  const em = e?.expectedMove ?? null;
  const distPc = p => (fin(p) && fin(spot) && spot !== 0 ? (p - spot) / spot * 100 : null);
  // every price in these cards is written at the MARKET's precision, taken from spot: an index move is 477.0, not 477.00,
  // and a euro move is 0.0041. Taking it per value instead would print the same book to different decimals card by card.
  const d = dp(spot ?? 1);
  const f = v => (fin(v) ? (+v).toFixed(d) : '–');

  // ① how far can price go — the straddle-implied move. An implied quantity, not a forecast we have scored here.
  const move = fin(em?.move) ? em.move : null;
  const c1 = card(1, 'How far can price go',
    move == null ? null : `± ${f(move)}`,
    move == null ? over ?? 'No expected move in today\'s book.'
      : `${f(em.lower)} – ${f(em.upper)}${fin(em.pct) ? ` · ${em.pct.toFixed(2)}%` : ''}${fin(e?.dte) ? ` by the main expiry, ${e.dte === 0 ? 'today' : `${e.dte} day${e.dte === 1 ? '' : 's'} away`}` : fin(em.dte) ? ` over ${Math.floor(em.dte)} days` : ''}. That is the move options are charging for, not one day's move.`,
    'descriptive', 'What the option market is charging for a move, not a forecast this desk has scored. The tested range lines are the vol forecast, on the Chart tab.', 'panel.opt.terrain');

  // ② which levels are in reach — the walls against the implied move. NEVER a probability: the lines are null vs placebo.
  const cw = fin(e?.callWall) ? e.callWall : null, pw = fin(e?.putWall) ? e.putWall : null;
  const inBand = p => (fin(p) && fin(move) && fin(spot) ? Math.abs(p - spot) <= move : null);
  // site review 2026-12-28: the S&P put wall, 13% away, sat under a heading that called the levels "in reach". Each wall now says
  // for itself whether it is inside the implied move, and a wall outside it is called out of reach in so many words.
  const band = fin(em?.pct) ? `±${em.pct.toFixed(2)}% ` : '';
  const wallWord = (p, name) => `${name} ${pc(distPc(p))}${p == null || move == null ? '' : inBand(p) ? ', inside the move options price' : ', further than the move options price'}`;
  // a put wall above the price is puts already in the money, not a floor: said, with the nearest large put strike under the price (gold 2026-12-30: 3590 here, 3540 on the bar)
  const under = pw != null && spot != null && pw > spot ? levelsOf(e0, { now }).filter(l => l.kind === 'put_wall' && l.book === 'main' && l.price < spot).sort((a, b) => b.price - a.price)[0] : null;
  const itmTxt = pw != null && spot != null && pw > spot ? ` The put wall is above the price now, so those puts are in the money, not support${under ? `; the nearest large put strike below the price is ${f(under.price)}` : ''}.` : '';
  const c2 = card(2, 'Are the walls in reach',
    cw == null && pw == null ? null : `${pw == null ? '–' : f(pw)} / ${cw == null ? '–' : f(cw)}`,
    cw == null && pw == null ? over ?? 'No walls in today\'s book.'
      : `P${(move != null && pw != null && cw != null && inBand(pw) === inBand(cw)
        ? `ut wall ${pc(distPc(pw))}, call wall ${pc(distPc(cw))}: both ${inBand(pw) ? `inside the ${band}move options price` : `further than the ${band}move options price`}`
        : `${wallWord(pw, 'ut wall')}; ${wallWord(cw, 'call wall')}`)}.${move == null ? ' No option move to compare with.' : ''}${fin(e?.dte) ? ` From the main expiry, ${e.dte === 0 ? 'today' : `${e.dte} day${e.dte === 1 ? '' : 's'} away`}.` : ''}${cw != null || pw != null ? ' Measured from the price when the book was read this morning; the words at the top use the price now.' : ''}${itmTxt}`,
    'null', 'Our own captures, 3.5 years of Databento gold and 6 years of euro all found these lines no more respected than shifted placebo lines beside them. Where the book sits, not where price will turn.', 'panel.opt.lines');

  // ③ long or short gamma: the core's one state, a position. The tested range sentence is quoted on the S&P 500 only.
  const gv = gammaVerdict(id), g = e?.gamma ?? null, q = gammaEvidenceOf(id).quote;
  const c3 = card(3, 'Are dealers long or short gamma', g?.state ? gammaShort(g) : null,
    // no read: the reason, and which book it is the reason for (site review 2026-12-28: the Dow said "40 contracts" with no date on it)
    !g?.state ? `${gammaLine(g).replace(/^n/, 'N')}.${e?.oiAsOf || e?.savedAt ? ` ${gammaTimes({ bookDay: e.oiAsOf ?? null, capturedAt: Date.parse(e.savedAt ?? ''), priceAt: e.basisAt ?? null })}.` : ''}` : `At ${f(g.price)}${gammaSwitch(g) ? `; ${gammaSwitch(g)}, counting every expiry` : ''}. ${gammaMoved(g) ? `${gammaMoved(g)} ` : ''}${q ? `${q} ` : ''}${gammaTimes(g)}.`,
    gv.tag, gv.why, 'panel.opt.dealers');

  // ④ calmer or more nervous — at-the-money IV and the shape of the term structure.
  const iv = fin(e?.atmIV) ? e.atmIV : null;
  const shape = String(e?.termShape ?? '').toLowerCase();   // js/ivMetrics.js: upward | inverted | flat, the longest expiry's vol less the nearest's
  const c4 = card(4, 'Calmer or more nervous',
    iv == null ? null : `${(iv * (iv < 1 ? 100 : 1)).toFixed(1)}%`,
    iv == null ? 'No at-the-money vol in today\'s book.'
      : `The yearly rate of movement options charge for${fin(e?.dte) ? `, main expiry, ${e.dte} day${e.dte === 1 ? '' : 's'} out` : ''}. ${shape === 'inverted' ? 'Near dates cost more than later ones: traders expect more movement soon.' : shape === 'upward' ? 'Later dates cost more than near ones, which is the usual calm shape.' : shape === 'flat' ? 'Near and later dates cost about the same.' : 'Read it against this market\'s own recent range, not as an absolute level.'}`,
    'descriptive', 'A reading of what vol is being charged. The desk\'s tested vol work is the forecast ladder, scored on the Chart tab, not this number.', isIndex(id) ? 'panel.opt.smile' : 'panel.opt.terrain');   // the smile panel is index only

  // ⑤ how many puts and calls are open — the whole book, both sides counted (js/gammaState.js bookOI). A level, not a change, and it does not show who bought.
  const bk = e?.gamma?.bookOI, whole = bk && bk.calls >= 1000 && bk.puts >= 1000, pcr = whole ? bk.puts / bk.calls : null;
  const c5 = card(5, 'How many puts and calls are open',
    pcr == null ? null : `${pcr.toFixed(2)} puts per call`,
    !bk ? 'The whole book was not read today.'
      : `${Math.round(bk.puts).toLocaleString('en-GB')} puts and ${Math.round(bk.calls).toLocaleString('en-GB')} calls over ${bk.expiries} ${bk.expiries === 1 ? 'expiry' : 'expiries'}.${whole ? '' : ' Too few on one side for a ratio.'} It does not show who bought and who sold.`,
    'descriptive', 'A count of open contracts, not a signal: untested here, and it carries no direction.', 'panel.opt.putcall');

  // ⑥ which side is dearer — the risk reversal. OI Lab v2 asks "what changed overnight" here; that needs the previous
  //    capture, which this tab does not hold, and a delta invented from one snapshot would be worse than no card.
  // One sign on the site (2026-12-29): call vol minus put vol. The headline is the skew table's 25-delta figure when that pull has this market; the main expiry's own book,
  // read about 3% either side of the price and stored the other way round, is printed beside it by name. Two definitions, one direction.
  const own = rrSite(e?.riskReversal), s25 = fin(skew?.pairRr) ? skew.pairRr : null, rr = s25 ?? own;
  const tn = { '1w': '1-week', '3m': '3-month' }[skew?.tenor] ?? '1-month', ownTxt = own == null ? '' : `the main expiry${fin(e?.dte) ? ` (${e.dte}d)` : ''}, about 3% either side of the price`;
  const c6 = card(6, 'Which side is dearer',
    rr == null ? null : `${rr > 0 ? '+' : ''}${rr.toFixed(2)}`,
    rr == null ? 'No risk reversal in today\'s book.'
      : `${rrSide(rr)}: ${Math.abs(rr) < 0.005 ? 'protection costs the same both ways' : rr < 0 ? 'traders pay more to protect against a fall' : 'traders pay more to protect against a rise'}. Call price less put price, in vol points, ${s25 != null ? `${tn}${ownTxt ? `; for ${ownTxt}: ${own > 0 ? '+' : ''}${own.toFixed(2)}` : ''}` : ownTxt}. In currencies it gave no useful guide to the next day's direction when we tested it; for the rest there is too little data to tell.`,
    'underpowered', 'positioning-flow-rr: a next-day direction gain from the FX risk reversal is ruled out. "RR stays vol / skew information, not a direction lean."', 'panel.opt.skew');

  // THE ANSWER FIRST (site review 31 Dec 2026): each card opens on its answer in plain words and one line of meaning; its figures (value, words above) are one press below the six.
  const days = fin(e?.dte) ? (e.dte === 0 ? 'by the end of today' : `over the next ${e.dte} day${e.dte === 1 ? '' : 's'}`) : 'by the main expiry';
  const say = (c, answer, plain) => Object.assign(c, c.value == null ? {} : { answer, plain });
  say(c1, fin(em?.pct) ? `About ${em.pct.toFixed(1)}% either way` : c1.value, `What options are charging for ${days}: between ${f(em?.lower)} and ${f(em?.upper)}. It does not say which way.`);
  const pin = inBand(pw), cin = inBand(cw), both = pw != null && cw != null;
  say(c2, move == null ? 'The biggest bets, each side' : both ? (pin && cin ? 'Both are in reach' : pin ? 'Only the one below is' : cin ? 'Only the one above is' : 'No, both are far off') : (pin || cin) ? 'The one we hold is' : 'No, it is far off',
    `${[pw == null ? '' : `Biggest put bets at ${f(pw)}${move == null ? '' : pin ? ', in reach' : ', too far'}`, cw == null ? '' : `biggest call bets at ${f(cw)}${move == null ? '' : cin ? ', in reach' : ', too far'}`].filter(Boolean).join('; ').replace(/^b/, 'B')}. In our tests price was no more likely to turn there than anywhere else.`);
  if (both && pin !== cin && pw > cw) c2.answer = pin ? 'Only the one above is' : 'Only the one below is';
  say(c3, `${g?.state === 'long' ? 'Long' : 'Short'} gamma, we estimate`, `${g?.switchPrice != null && fin(g.switchPrice) ? `It would turn ${g.state === 'long' ? 'short below' : 'long above'} ${f(g.switchPrice)}. ` : ''}This adds up every option on the book. It gives no direction.`);
  say(c4, shape === 'inverted' ? 'Nervous about the near term' : shape === 'upward' ? 'Calm: the usual shape' : shape === 'flat' ? 'No lean either way' : `Options charge for ${c4.value} a year`, shape === 'inverted' ? 'Near dates cost more than later ones, so traders expect movement soon.' : shape === 'upward' ? 'Later dates cost more than near ones, as they usually do.' : shape === 'flat' ? 'Near and later dates cost about the same.' : 'Read it against this market\'s own recent range.');
  if (pcr != null) say(c5, pcr > 1.1 ? 'More puts than calls' : pcr < 0.9 ? 'More calls than puts' : 'About the same of each', `${pcr >= 1 ? `${pcr.toFixed(1)} puts for every call` : `${(1 / pcr).toFixed(1)} calls for every put`}. It does not show who bought and who sold.`);
  if (rr != null) say(c6, Math.abs(rr) < 0.005 ? 'Neither side' : rr < 0 ? 'Protection against a fall' : 'Protection against a rise', `${Math.abs(rr) < 0.005 ? 'Protection costs the same both ways.' : `Traders pay more for it than for the other side.`} ${/^[A-Z]{6}$/.test(String(id ?? '')) ? 'In our tests it was no guide to the next day.' : 'We have too little data to say whether it means anything for the next day.'}`);
  return [c1, c2, c3, c4, c5, c6];
}

const ldnStamp = v => { const t = Date.parse(v ?? ''); return fin(t) && /T/.test(String(v)) ? `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(t)} London` : String(v ?? ''); };
/** The six cards as HTML. Each is a button so it can carry the reader to its panel. */
export function readHtml(cards, { asOf = null } = {}) {
  if (!cards?.length) return '';
  const one = c => {
    const t = TAGS[c.tag] ?? TAGS.descriptive;
    return `<button type="button" class="or-c" data-goto="${esc(c.goto ?? '')}" title="${esc(c.why ?? '')}">`
      + `<span class="or-n">${c.n}</span>`
      + `<span class="or-q">${esc(c.q)}</span>`
      + `<span class="or-a${c.value == null ? ' or-none' : c.answer ? ' or-say' : ''}">${c.value == null ? 'no read' : esc(c.answer ?? c.value)}</span>`
      + `<span class="or-w">${esc(c.plain ?? c.words)}</span>`
      + `<span class="or-f"><span class="or-t or-${t.tone}">${esc(t.label)}</span></span>`
      + '</button>';
  };
  return `<div class="oprd-grid">${cards.map(one).join('')}</div>`
    + `<details class="or-figs" data-keep="opt-read-figs"><summary class="muted">The figures behind the six answers</summary>${cards.filter(c => c.value != null && c.answer).map(c => `<p class="muted"><b>${c.n}. ${esc(c.q)}: ${esc(c.value)}</b> ${esc(c.words)}</p>`).join('')}<p class="or-foot muted">The main expiry is days away on some markets and weeks on others, so cards 1, 2 and 4 cannot be compared from one market to the next. The tag on each card says what our own tests found.${asOf ? ` Book saved ${esc(ldnStamp(asOf))}.` : ''}</p></details>`;
}
