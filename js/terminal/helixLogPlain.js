// js/terminal/helixLogPlain.js: the Helix Live log in plain words (review of 31 Dec 2026: "the log is full of codes").
// The alert itself (its headline, its spoken line, its id) is unchanged: this turns the written headline into a sentence where it is LISTED, so alerts saved
// before this file existed read the same way. A headline from the wire, or one with none of these patterns, comes back as it was.
// Pure: no DOM. Tested in helixLogPlain.test.mjs.
const CODE = { Euro: 'EUR', Dollar: 'USD', Pound: 'GBP', Yen: 'JPY', Aussie: 'AUD', Kiwi: 'NZD', Loonie: 'CAD', Franc: 'CHF', Krone: 'NOK', Krona: 'SEK', Yuan: 'CNH', Rand: 'ZAR' }, W = Object.keys(CODE).join('|');
/** p50, p75, p90 in the words the Pair ladder and the charts use for the same lines. */
const LINE = { p50: 'usual', p75: 'big-day', p90: 'extreme' };
const LEVELS = [
  [/the prior day high/, "the previous day's high"], [/the prior day low/, "the previous day's low"],
  [/the prior day VAH/, "the top of the previous day's busiest price range"], [/the prior day VAL/, "the bottom of the previous day's busiest price range"], [/the prior day POC/, "the previous day's most traded price"],
];
const expiry = s => s.replace(/^today's expiry$/, 'options that end today').replace(/^(?:the )?1-day expiry$/, 'options that end in a day').replace(/^(?:the )?(\d+)-day expiry$/, 'options that end in $1 days').replace(/^one expiry$/, 'one set of options');
const times = n => (n === 1 ? 'a normal day\'s move' : `${n} normal days' moves`);

/** One headline as it is listed. kind = the alert's own kind; a news headline is never touched. */
export function plainLog(headline, kind = null) {
  const s0 = String(headline ?? ''); if (kind === 'news' || kind === 'stock' || kind === 'release') return s0;
  let s = s0.replace(new RegExp(`\\b(${W}) / (${W})\\b`, 'g'), (_, a, b) => `${CODE[a]}/${CODE[b]}`);
  s = s.replace(/ more than ([\d.]+)u (above|below) the open$/, (_, n, d) => ` is ${d === 'above' ? 'up' : 'down'} by more than ${times(+n)} since midnight`)
    .replace(/ back near the open$/, ' is back near where it started the day')
    .replace(/ touche(?:s|d) its (upper|lower) (p50|p75|p90) line$/, (_, d, q) => ` has reached its ${LINE[q]} ${d === 'upper' ? 'high' : 'low'} for the day`)
    .replace(/: 20 EMA crosses (above|below) the 50$/, (_, d) => `: its short-term average price has crossed ${d} the longer one`)
    .replace(/ ([\d.]+)σ (above|below) its VWAP$/, (_, n, d) => ` is stretched ${d} its average price today, ${n} times its usual distance`)
    .replace(/ is back at its VWAP$/, ' is back at its average price today')
    .replace(/ is closing in on /, ' is close to ').replace(/ moves (above|below) /, ' has gone $1 ');
  for (const [re, w] of LEVELS) s = s.replace(re, w);
  s = s.replace(/the gamma flip of ((?:the )?[\w'-]+(?: expiry)?) \(strike by strike\)/, (_, e) => `the gamma flip of ${expiry(e)}`)
    .replace(/the (main |large )?(call|put) (?:wall|strike) \(([^)]*)\)/, (_, m, k, e) => `${m === 'large ' ? 'a large' : 'the main'} ${k} strike of ${expiry(e)}`)
    .replace(/the (call|put) wall of ((?:the )?[\w'-]+ expiry|one expiry)/, (_, k, e) => `the main ${k} strike of ${expiry(e)}`)
    .replace(/the max pain \(([^)]*)\)/, (_, e) => `the max pain price of ${expiry(e)}`);
  return s;
}
/** How unusual, in the same words: "A wider range by now on only 1 of the last 17 trading days". */
export const plainUnusual = t => String(t ?? '')
  .replace(/^A wider range by now on only (\d+) of the last (\d+) trading days$/, 'A busy day for it: only $1 of the last $2 had moved this much by now')
  .replace(/^The widest range by this time of day in (\d+) trading days$/, 'Its busiest day by this time in $1 trading days')
  .replace(/^Further from VWAP by now on only (\d+) of the last (\d+) trading days$/, 'Further than usual from its average price: only $1 of the last $2 days were as far by now')
  .replace(/^The furthest from VWAP by this time of day in (\d+) trading days$/, 'The furthest from its average price by this time in $1 trading days');
