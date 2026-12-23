// js/deskPlain.js: the desk commentary as a READER should see it. PURE: text in, text out. Tested in js/deskPlain.test.mjs.
//
// WHY (2026-12-23, the first run that explained the calls): 44 of 51 cards carried internal names ("levels_structure", "ol_rem"), 11 stated the desk's own hidden
// side under a different call ("The desk holds a small LONG" under FLAT), 8 read as instructions ("kill the short"), and a typical card ran to 105 words.
// The prompt now asks for plain words (js/deskRun.js), and this file enforces it on every public card, so it does not depend on the model:
//   1. internal names become plain ones, and brackets that only cite sources go;
//   2. a sentence that states the desk's own side, or a side other than the site's call, is dropped;
//   3. a sentence that tells the reader what to do is dropped;
//   4. each field keeps whole sentences up to a word limit.
// Applied when the public book is BUILT (js/deskPublic.js), never to the stored run: the scored record keeps every word the desk wrote.
import { FEED_LABEL } from './feedLabels.js';

/** Analyst ids and the number names that leak out of the data feeds. A name on neither list loses its underscores. */
export const PLAIN = {
  levels_structure: 'the levels read', vol_iv: 'the volatility read', global_market: 'the global markets read', options_oi: 'the options read', credit_funding: 'the credit read',
  rates_cb: 'the rates read', yields_curve: 'the yields read', events_news: 'the events read', macro_economy: 'the economy read', cot_positioning: 'the positioning read', evidence_memory: 'past tests',
  ol_rem: 'range left below', oh_rem: 'range left above', ol_vs_med: 'move down against its usual', oh_vs_med: 'move up against its usual', hl_vs_med: 'range against its usual',
  hl_median: 'usual daily range', hl_p50: 'usual daily range', hl_75: 'big-day range', hl_p75: 'big-day range', hl_5d: 'usual 5-day range', vol_annual: 'yearly volatility', vol_pct: 'volatility rank',
  cone_5d: '5-day volatility rank', cone_21d: '21-day volatility rank', expectP75: 'chance of a big day', hlP50: 'usual daily range',
};
const escRx = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const FEED_KEYS = Object.keys(FEED_LABEL).filter(k => /[/-]/.test(k)).sort((a, b) => b.length - a.length);
const FEED_RX = new RegExp(`(?<![\\w/-])(${FEED_KEYS.map(escRx).join('|')})(?![\\w/-])`, 'g');
const ID = /(?:[a-z]+(?:_[a-z0-9]+)+|[a-z]+(?:-[a-z0-9]+)*\/[a-z][a-z-]+|[a-z]+(?:-[a-z0-9]+){2,})/;
const isCite = inner => inner.split(/[;,/&]| and /).map(x => x.trim()).filter(Boolean).every(x => new RegExp(`^${ID.source}$`).test(x) || x in PLAIN || x in FEED_LABEL);

/** Internal names to plain words; a bracket holding only source ids is removed. */
export function plainNames(text) {
  let s = String(text ?? '').replace(/\b(?:the )?desk's ([a-z]+_[a-z_0-9]+)/gi, '$1');
  s = s.replace(/\s*[[(]([^\][()]*)[\])]/g, (m, inner) => (inner.trim() && isCite(inner) ? '' : m));
  s = s.replace(/\b([a-z]+(?:_[a-z0-9]+)+)\/[a-z][a-z-]+(?:\/[a-z][a-z-]+)?\b/g, (m, a) => (a in PLAIN ? a : m));   // "rates_cb/policy-rates": the analyst is enough
  s = s.replace(FEED_RX, m => FEED_LABEL[m]);
  s = s.replace(/\b[a-z]+(?:_[a-z0-9]+)+\b|\bexpectP75\b|\bhlP50\b/g, m => PLAIN[m] ?? (/^risk_o/.test(m) ? m.replace('_', '-') : m.replace(/_/g, ' ')));
  s = s.replace(/\bp50\b/g, 'median').replace(/\bp75\b/g, 'big-day').replace(/\bp90\b/g, 'extreme');
  s = s.replace(/\bat\/below\b/g, 'at or below').replace(/, grade U\b|\(grade U[^)]*\)/g, '').replace(/^[a-z]/, m => m.toUpperCase());
  return s.replace(/\bthe the\b/gi, 'the').replace(/\s+([.,;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

export const sentences = text => String(text ?? '').split(/(?<=[.!?])\s+(?=[A-Z"'(])/).map(x => x.trim()).filter(Boolean);
const words = s => s.split(/\s+/).filter(Boolean).length;

const OWN_SIDE = /\bdesk(?:'s)?(?: own)? (?:book|side|position|legs?|dissent)\b|\bdissent\b|\b(?:the )?desk(?:'s)?\b[^.;]{0,60}\b(?:LONG|SHORT|FLAT|a side|carries a direction|stands? aside)\b|\bdesk\b[^.;]{0,40}\b(?:is|goes|stays|holds?|keeps?|wants?|takes?) (?:a )?(?:small |modest |clear )?(?:long|short|flat)\b/;
const DESK_VIEW = /\bdesk(?:'s)?\b[^.;]{0,30}\b(?:sees?|reads? it|concurs?|agrees?|disagrees?|adopts?|leans?|prefers?|book|legs?|longs?|shorts?|ruling|manager)\b|\b(?:the|our|three|two|all|index|metals?|FX) (?:[\w-]+ )?(?:longs|shorts)\b|\bGlobal Manager\b/i;   // the desk as a second voice beside the site's call
const SIDE_NOUN = /\b(?:clear|small|modest|the|a) (?:long|short) (?:side|read|zone|leg|case|entry)\b/i;
const TELLS = /\b(?:avoid (?:adding|chasing|entering)|(?:no|don'?t|do not|never) (?:add|chase|adding|chasing|enter)\b|stand(?:s|ing)? aside|kills? the (?:long|short)|(?:confirm|flip)s? the (?:long|short)|add(?:ing)? into|stay (?:small|out|flat)|take profits?|(?:cut|trim|reduce) (?:the )?(?:size|position)|size (?:down|up)|(?:buy|sell) (?:the|on|into|a|any)|enter (?:long|short)|wait for (?:a|the) (?:entry|pullback)|no entry|tradeable|not (?:line-break )?trades?)\b/i;

/** Opening, closing or triggering a position, in any of the ways it slipped through (2026-12-23: "would push JPY to +1 and open the long"). Speculators' positions
 *  ("speculators hold shorts in the euro") are a fact and pass: the closing verbs need "the", and nobody else's name in front. */
const OPENS = /\b(?:(?:re)?open|enter|initiate|establish|put on|scale into|trigger|activate|unlock|green-?light|justif(?:y|ies)|earn)(?:s|es|ed|ing)?\s+(?:(?:a|an|the|any|another|new|fresh|small|full|its|our|that|this)\s+)*(?:long|short)s?\b(?!-|\s+of\b)|\b(?:close|cover|exit|take|ride|press|hold|keep|run|flip)(?:s|es|d|ed|ing)?\s+(?:the|our|its|this|that)\s+(?:long|short)s?\b(?!-)|\bgo(?:es|ing)?\s+(?:long|short)\b(?!-)/i;
/** The desk's own currency score ("JPY to +1"): its hidden side, never a fact about the market. */
const DESK_SCORE = /\b(?:USD|EUR|GBP|JPY|AUD|NZD|CAD|CHF)\b[^.;,]{0,20}\b(?:to|at|from)\s*[+−-]\s?[12]\b(?!%|\.\d)/;
/** Data the text itself calls stale, and the dealer-pin reading (tested null on this site: gamma-regime-trades, max pain) told as an effect. A gamma state of its own goes
 *  too: the site has one per market, the core's (js/gammaState.js), and commentary is written hours before it. */
const STALE_OR_NULL = /\b\d{2,} days? (?:stale|old)\b|\b(?:PIN|BREAKOUT)\b|\bmax pain\b|\b(?:[Pp]ositive|[Nn]egative|[Ll]ong|[Ss]hort) gamma\b|\bcaps? rather than break/;

/** Why a sentence may not be shown under `call`, or null. */
export function blocked(sentence, call = null) {
  const s = String(sentence ?? '');
  if (OPENS.test(s)) return 'instruction';
  if (OWN_SIDE.test(s) || SIDE_NOUN.test(s) || DESK_VIEW.test(s) || DESK_SCORE.test(s)) return 'own side';
  if (TELLS.test(s)) return 'instruction';
  if (STALE_OR_NULL.test(s)) return 'stale or disproved';
  const sides = s.match(/\b(?:STRONG_)?(?:LONG|SHORT)\b/g) ?? [];
  if (call && sides.some(x => x.replace('STRONG_', '') !== call)) return 'another side';
  return null;
}

/** A field for the screen: plain names, blocked sentences dropped, whole sentences up to `max` words (the first allowed sentence always stays). */
export function plainField(text, { call = null, max = 60, risk = null } = {}) {
  const out = []; let n = 0;
  for (const raw of sentences(text)) {
    if (blocked(raw, call)) continue;
    // one risk word on the site: a sentence calling the day risk-on or risk-off when the core risk state says otherwise is dropped
    const rw = risk && raw.match(/\brisk[- _](on|off)\b(?!-and)/i); if (rw && `risk-${rw[1].toLowerCase()}` !== risk) continue;
    const s = plainNames(raw), w = words(s);
    if (!s) continue;
    if (out.length && n + w > max) break;
    out.push(s); n += w;
  }
  return out.join(' ');
}

/** The code-written explanation when nothing the desk wrote may be shown. */
export const fallbackWhy = row => (row?.why ? `${row.call === 'FLAT' ? 'No side is strong enough to call' : 'The inputs behind the call'}: ${String(row.why).replace(/[.\s]+$/, '')}.` : '');
