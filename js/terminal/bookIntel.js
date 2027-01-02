/**
 * Book intelligence (Desk Terminal, Overview, under the book headline): a compact strip and three or four sentences
 * written by template from numbers the page already has. No model call, no new score, no forecast.
 * ONE BOOK (2026-12-25): the published calls on screen (the page's cards), one equal unit each, never the desk run's own paper book. A run of the
 * old shape (cards with their own sizes, no `call`) still reads as it was written.
 *   risk state           run.head.book.global (the core risk state's word; on an old run the desk's own ruling, with its conviction);
 *   net concentration    js/deskExposure.js netExposure on the calls (an old run: after its cap);
 *   effective bets       /api/desk-risk (js/deskRisk.js bookRisk) on today's book; the bullet names the concentration group
 *                        (js/terminal/bookView.js) with the fewest independent bets per card;
 *   largest scenario     the worst book total over /api/scenarios (js/scenarioEngine.js), via scenarioMatrix;
 *   against the view     js/terminal/bookView.js viewCheck: FX cards whose direction is the opposite of what their two
 *                        currencies' biases imply ("x of y cards agree with their currency bias").
 * Pure. Tested in js/terminal/bookView.test.mjs.
 */
import { exposureRows, concentration, flagText, viewCheck, viewTally, liveCards, exposureAgainstView, EQUITY } from './bookView.js';
import { worstRow } from './scenarioMap.js';
import { groupOf } from '../deskPack.js';
import { callsInWords } from '../publishedBook.js';

const n2 = v => (Number.isFinite(v) ? (Math.round(v * 100) / 100).toString() : '–');
const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + n2(Math.abs(v));
// the core's word is neutral; the book keeps its older spelling for it (js/deskPublic.js), which is never shown
const toneTxt = t => String(t ?? '').replace(/_/g, '-') || 'no ruling';
// the desk login reads a net position as a lean (bullish / bearish), never as a position (long / short)
const sideTxt = (net, k) => { const w = globalThis.deskIsViewer?.() ? (net > 0 ? 'bullish' : 'bearish') : (net > 0 ? 'long' : 'short'); return k === EQUITY ? `${w} equities` : `${w} ${k}`; };
const list = xs => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/**
 * ctx: { run, cards (the calls on screen; default the run's own), risk (the /api/desk-risk body, optional), matrix (scenarioMatrix, optional) }.
 * Returns { tiles: [{ k, v, s, tone }], bullets: [string], facts } (facts: the numbers, for tests).
 */
export function bookIntel({ run, cards: shown = null, risk = null, matrix = null, factor = null }) {
  const book = run?.head?.book ?? {}, cards = shown ?? book.instruments ?? {}, ccyView = book.currencies && Object.keys(book.currencies).length ? book.currencies : run?.debate?.currency?.view?.currencies ?? {};
  const live = liveCards(cards), isFx = n => /^fx_/.test(groupOf(n) ?? ''), fx = live.filter(([n]) => isFx(n)).length, pub = live.some(([, c]) => c.call);
  const tone = book.global?.tone ?? run?.debate?.global?.view?.tone ?? null, core = !!book.global?.toneFrom && book.global.toneFrom !== 'desk', conv = core ? null : run?.debate?.global?.view?.conviction ?? null;   // the desk's conviction was about its own ruling, not about the core's word
  const rows = exposureRows(cards).filter(r => r.key !== EQUITY), top = rows[0] ?? null, cap = book.exposure?.cap ?? null;
  const flags = concentration(cards, risk?.ok ? risk : null);
  // the bullet names the tightest group: the fewest independent bets per card (the largest by units when no correlations)
  const flag = flags.filter(f => f.bets).sort((a, b) => a.bets.bets / a.bets.of - b.bets.bets / b.bets.of || b.units - a.units)[0] ?? flags[0] ?? null;
  const tally = viewTally(viewCheck(cards, ccyView));
  const worst = worstRow(matrix);
  const worstCards = worst ? Object.entries(worst.cells).filter(([, v]) => Number.isFinite(v) && v < 0).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([n]) => n) : [];
  // ONE effective-bets figure (site review 2026-12-28: 4.73 here, 3.55 "the headline figure" on Analytics): the factor model's when it has loaded; the short-window
  // figure from the daily correlations only until then, and it says which it is
  const fb = factor?.ok && Number.isFinite(factor.concentration?.effectiveBets) ? { bets: factor.concentration.effectiveBets, of: factor.cards, days: factor.days } : null;
  const eb = fb ?? (risk?.ok ? { bets: risk.effectiveBets, of: risk.cards, days: risk.days, short: true } : null);
  const cut = top ? (book.exposure?.cuts ?? []).find(c => c.ccy === top.key) : null;
  // for the published calls only a currency that a currency-pair call sits on can run against the currency read: gold is priced in dollars, it is not a dollar view
  const vsView = exposureAgainstView(pub ? Object.fromEntries(rows.filter(r => r.cards.some(c => isFx(c.name))).map(r => [r.key, r.net])) : book.exposure?.after ?? null, ccyView);
  const priced = r => (pub && r && !r.cards.some(c => isFx(c.name)) ? ' (only because these markets are priced in dollars: none of the calls is on a currency)' : ''), callW = pub ? 'call' : 'card';
  // the cards whose legs carry equal biases imply no direction, so they are out of the count; say so instead of a bare "6 of 6" out of 10
  const noViewTxt = tally.noView.length ? `${tally.noView.length} ${tally.noView.every(n => /JPY$/.test(n)) ? `yen cross${tally.noView.length === 1 ? '' : 'es'}` : `FX card${tally.noView.length === 1 ? '' : 's'}`} ${tally.noView.length === 1 ? 'has' : 'have'} equal biases on both currencies` : '';
  const biasWord = b => (b > 0 ? 'bullish' : 'bearish');

  const tiles = [
    { k: core ? 'Risk state' : 'Global call', v: core && /^mixed$/i.test(tone ?? '') ? 'neutral' : toneTxt(tone), s: core ? 'the core risk state' : conv ? `${conv} conviction · the Head's ruling` : "the Head's ruling", tone: /off/i.test(tone ?? '') ? 'dn' : /on/i.test(tone ?? '') ? 'up' : '' },
    { k: 'Largest net currency', v: top ? `${sideTxt(top.net, top.key)} ${n2(Math.abs(top.net))}` : '–', s: top ? `${top.cards.length} call${top.cards.length === 1 ? '' : 's'} · one unit per call${priced(top)}${cap && !pub ? ` · cap ±${cap}` : ''}` : pub ? 'no call on a currency' : 'no FX lean', tone: '' },
    { k: 'Effective bets', v: eb ? `${n2(eb.bets)} of ${eb.of}` : '–', s: eb ? `independent bets · ${eb.short ? `short-window variant, ${eb.days} sessions' correlations` : `the ${eb.days}-day factor model, as on Analytics`}` : (risk?.error ?? risk?.reason ?? 'risk read not loaded'), tone: '' },
    { k: 'Largest scenario loss', v: worst ? `${sgn(worst.total)} card-σ` : '–', s: worst ? `${worst.label}${worst.totalPct != null ? ` · ${sgn(worst.totalPct)}% of the book's gross size` : ''} · 1 card-σ = one size-1 ${callW} moving one usual day (one daily σ)` : matrix ? 'no listed scenario loses' : 'scenarios not loaded', tone: worst ? 'dn' : '' },
    { k: 'Against currency view', v: tally.judged ? `${tally.against.length} of ${tally.judged}` : '–', s: tally.judged ? `FX cards with a direction · ${tally.agree} agree with their currencies' biases${noViewTxt ? ` · ${noViewTxt}` : ''}` : pub && !fx ? 'none of the calls is on a currency pair' : 'no FX card with a ruling on its legs', tone: tally.against.length ? 'gold' : '' },
  ];

  const bullets = [];
  if (top) bullets.push(`The largest net currency ${pub ? 'total' : 'position'} is ${sideTxt(top.net, top.key)}, ${n2(Math.abs(top.net))} unit${Math.abs(top.net) === 1 ? '' : 's'} across ${top.cards.length} ${callW}${top.cards.length === 1 ? '' : 's'}${priced(top)}${!pub && cap != null && Math.abs(top.net) >= cap - 1e-9 ? `, at the ±${cap} cap` : ''}${!pub && cut ? ` (the cap cut it from ${sgn(cut.net)})` : ''}.`);
  if (vsView.length) bullets.push(`Net exposure against the currency view: ${list(vsView.map(r => `${sideTxt(r.net, r.ccy)} ${n2(Math.abs(r.net))} while the currency ruling is ${biasWord(r.bias)} (${sgn(r.bias)})`))}. The ${callW}s' legs add up the other way to the ruling.`);
  if (flag) bullets.push(`${flag.bets ? 'Tightest cluster' : 'Concentration'}: ${flagText(flag, { days: risk?.days ?? null })}`);
  if (worst) bullets.push(`The largest loss in the scenario set is "${worst.label}": ${sgn(worst.total)} card-σ${worst.totalPct != null ? ` (${sgn(worst.totalPct)}% of the book's gross size)` : ''}${worstCards.length ? `, most from ${list(worstCards)}` : ''}. Today's sensitivities, not a forecast.`);
  if (tally.judged) bullets.push(`${tally.agree} of the ${tally.judged} FX cards that have a direction agree with their currencies' biases${noViewTxt ? ` (${noViewTxt}: ${list(tally.noView.slice(0, 5))})` : ''}${tally.against.length ? `; against the currency view: ${list(tally.against.slice(0, 5))}${tally.against.length > 5 ? ` and ${tally.against.length - 5} more` : ''}` : ''}.`);
  if (pub) bullets.unshift(`One book is measured here: the ${live.length} published call${live.length === 1 ? '' : 's'}, ${callsInWords(cards)}, one equal unit each. They are calls, not positions.`);
  else if (bullets.length < 3) bullets.unshift(`The global ruling is ${toneTxt(tone)}${conv ? ` at ${conv} conviction` : ''}; the book holds ${live.length} live card${live.length === 1 ? '' : 's'}, ${fx} of them FX.`);
  return { tiles, bullets: bullets.slice(0, 5), facts: { tone, top, flag, worst, tally, eb, live: live.length, vsView } };
}
