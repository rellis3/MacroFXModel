/**
 * "The read" — the top of the Desk Terminal's Options tab (owner, 2026-12-18: OI Lab v2 "feels a little clunky ...
 * structure the data with the desk terminal template").
 *
 * OI Lab v2 already answers six questions in order (oi-dashboard-v2.html, card 06: how far can price go · which levels
 * will be reached · where hedging calms or amplifies · is the market calmer or more nervous · is positioning building ·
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
 *                 48.8% out-of-sample. So: equity indices get a range sentence, FX and commodities get no gamma read at
 *                 all, and no card ever implies mean reversion or a breakout.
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

const fin = Number.isFinite;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Decimals for a price, the same rule as the live gamma panel (js/terminal/gammaLivePanel.js dpFor). */
export const dp = p => (!fin(p) ? 2 : Math.abs(p) >= 1000 ? 1 : Math.abs(p) >= 100 ? 2 : Math.abs(p) < 10 ? 4 : 2);
export const px = p => (fin(p) ? (+p).toFixed(dp(p)) : '–');
/** Signed percent, one decimal. */
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v.toFixed(2)}%` : '–');

/** The tags a card can carry. `tone` drives the colour only; `why` is the sentence shown on hover. */
export const TAGS = {
  validated: { label: 'Tested', tone: 'up' },
  underpowered: { label: 'Underpowered', tone: 'gold' },
  null: { label: 'Null vs placebo', tone: 'dn' },
  descriptive: { label: 'Descriptive', tone: 'flat' },
  na: { label: 'Not carried here', tone: 'flat' },
};

/**
 * The gamma card's verdict for a market. The effect is an equity-index one: tested on NQ (underpowered) and SPX500
 * (validated), explicitly does NOT carry on FX, and was never run on commodities.
 */
export function gammaVerdict(id) {
  if (id === 'SPX500') return { tag: 'validated', why: 'gex-range-es: vol-matched range is wider on short-gamma days and quieter on long-gamma ones. Range only, never direction; about +0.15 survives return controls.' };
  if (id === 'NQ') return { tag: 'underpowered', why: 'gex-range: the NQ relation is present but was banked underpowered (its registered placebo was mis-specified). Range only, never direction.' };
  if (id === 'US30' || id === 'US2000') return { tag: 'na', why: 'The gamma-range effect was tested on the Nasdaq and the S&P, not on the Dow or the Russell.' };
  return { tag: 'na', why: 'The gamma-range effect was tested on FX and does not carry there (gex-range). Nothing is claimed from the gamma sign on this market.' };
}

/** One card. value may be null, in which case the card says what is missing instead. */
const card = (n, q, value, words, tag, why, goto) => ({ n, q, value, words, tag, why, goto });

/**
 * The six cards for one market.
 * e      a stored OI entry (the /api/core/oi shape: spot, expectedMove, callWall, putWall, gexFlip, maxPain, regime,
 *        pcRatio, atmIV, riskReversal, termShape, totalCallOI, totalPutOI)
 * id     the terminal's market id, used only to decide what may be said about gamma
 */
export function readCards(e, { id = null } = {}) {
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
    move == null ? 'No expected move in today\'s book.'
      : `${f(em.lower)} – ${f(em.upper)}${fin(em.pct) ? ` · ${em.pct.toFixed(2)}%` : ''}${fin(em.dte) ? ` over ${em.dte}d` : ''}, from the at-the-money straddle.`,
    'descriptive', 'What the option market is charging for a move, not a forecast this desk has scored. The tested range lines are the vol forecast, on the Chart tab.', 'panel.opt.terrain');

  // ② which levels are in reach — the walls against the implied move. NEVER a probability: the lines are null vs placebo.
  const cw = fin(e?.callWall) ? e.callWall : null, pw = fin(e?.putWall) ? e.putWall : null;
  const inBand = p => (fin(p) && fin(move) && fin(spot) ? Math.abs(p - spot) <= move : null);
  const near = [cw, pw].filter(p => inBand(p) === true).length;
  const c2 = card(2, 'Which levels are in reach',
    cw == null && pw == null ? null : `${pw == null ? '–' : f(pw)} / ${cw == null ? '–' : f(cw)}`,
    cw == null && pw == null ? 'No walls in today\'s book.'
      : `Put wall ${pc(distPc(pw))}, call wall ${pc(distPc(cw))}. ${move == null ? 'No implied move to compare.' : near === 2 ? 'Both inside the implied move.' : near === 1 ? 'One inside the implied move.' : 'Both outside the implied move.'}`,
    'null', 'Our own captures, 3.5 years of Databento gold and 6 years of euro all found these lines no more respected than shifted placebo lines beside them. Where the book sits, not where price will turn.', 'panel.opt.lines');

  // ③ calms or amplifies — a RANGE sentence on the equity indices, nothing at all elsewhere.
  const gv = gammaVerdict(id);
  const reg = String(e?.regime ?? '').toUpperCase();
  const flip = fin(e?.gexFlip) ? e.gexFlip : null;
  const long = reg === 'PIN' || (fin(e?.gex) && e.gex > 0);
  const c3 = gv.tag === 'na'
    ? card(3, 'Calms or amplifies', '–', 'The gamma-range effect is an equity-index one and does not carry here, so nothing is read from the gamma sign on this market.', gv.tag, gv.why, 'panel.opt.gammalive')
    : card(3, 'Calms or amplifies',
      reg ? (long ? 'LONG γ' : 'SHORT γ') : null,
      !reg ? 'No gamma regime in today\'s book.'
        : long
          ? `Quieter than a vol-matched baseline is the tested state.${flip == null ? '' : ` Flip ${f(flip)}, ${pc(distPc(flip))}.`}`
          : `Short gamma has run close to ordinary movement in the tests.${flip == null ? '' : ` Flip ${f(flip)}, ${pc(distPc(flip))}.`}`,
      gv.tag, gv.why, 'panel.opt.gammalive');

  // ④ calmer or more nervous — at-the-money IV and the shape of the term structure.
  const iv = fin(e?.atmIV) ? e.atmIV : null;
  const shape = String(e?.termShape ?? '').toLowerCase();
  const c4 = card(4, 'Calmer or more nervous',
    iv == null ? null : `${(iv * (iv < 1 ? 100 : 1)).toFixed(1)}%`,
    iv == null ? 'No at-the-money vol in today\'s book.'
      : `At-the-money implied vol${shape ? `, term structure ${shape}` : ''}. ${shape === 'backwardation' ? 'Near-dated vol is dearer than far: the market is paying up for the next few days.' : shape === 'contango' ? 'Far-dated vol is dearer than near: no near-term event premium.' : 'Read against this market\'s own recent range, not an absolute level.'}`,
    'descriptive', 'A reading of what vol is being charged. The desk\'s tested vol work is the forecast ladder, scored on the Chart tab, not this number.', 'panel.opt.smile');

  // ⑤ is positioning building — the put/call open-interest ratio. An FX future's ratio has no natural "neutral",
  //    so the panel underneath reads it against its own history; the card gives the level and says so.
  const pcr = fin(e?.pcRatio) ? e.pcRatio : null;
  const oiTot = (fin(e?.totalCallOI) ? e.totalCallOI : 0) + (fin(e?.totalPutOI) ? e.totalPutOI : 0);
  const c5 = card(5, 'Is positioning building',
    pcr == null ? null : `P/C ${pcr.toFixed(2)}`,
    pcr == null ? 'No put/call ratio in today\'s book.'
      : `${oiTot > 0 ? `${Math.round(oiTot).toLocaleString('en-GB')} contracts of open interest. ` : ''}The ratio has no natural neutral, so it is read against this market\'s own past, below.`,
    'descriptive', 'A level, not a signal. The panel below puts it in its own history.', 'panel.opt.putcall');

  // ⑥ which side is dearer — the risk reversal. OI Lab v2 asks "what changed overnight" here; that needs the previous
  //    capture, which this tab does not hold, and a delta invented from one snapshot would be worse than no card.
  const rr = fin(e?.riskReversal) ? e.riskReversal : null;
  const c6 = card(6, 'Which side is dearer',
    rr == null ? null : `${rr > 0 ? '+' : ''}${rr.toFixed(2)}`,
    rr == null ? 'No risk reversal in today\'s book.'
      : `${rr > 0 ? 'Puts' : 'Calls'} are the dearer side (put vol minus call vol, about 3% either side of spot). Skew information only — it has been tested as a direction lean and ruled out.`,
    'underpowered', 'positioning-flow-rr: a next-day direction gain from the FX risk reversal is ruled out. "RR stays vol / skew information, not a direction lean."', 'panel.opt.skew');

  return [c1, c2, c3, c4, c5, c6];
}

/** The six cards as HTML. Each is a button so it can carry the reader to its panel. */
export function readHtml(cards, { asOf = null } = {}) {
  if (!cards?.length) return '';
  const one = c => {
    const t = TAGS[c.tag] ?? TAGS.descriptive;
    return `<button type="button" class="or-c" data-goto="${esc(c.goto ?? '')}" title="${esc(c.why ?? '')}">`
      + `<span class="or-n">${c.n}</span>`
      + `<span class="or-q">${esc(c.q)}</span>`
      + `<span class="or-a${c.value == null ? ' or-none' : ''}">${c.value == null ? 'no read' : esc(c.value)}</span>`
      + `<span class="or-w">${esc(c.words)}</span>`
      + `<span class="or-f"><span class="or-t or-${t.tone}">${esc(t.label)}</span></span>`
      + '</button>';
  };
  return `<div class="or-grid">${cards.map(one).join('')}</div>`
    + `<p class="or-foot muted">Six questions in the order OI Lab v2 asks them. Every card says what the Evidence Book found for it: five of the six are readings of the book, not tested claims.${asOf ? ` Book saved ${esc(asOf)}.` : ''}</p>`;
}
