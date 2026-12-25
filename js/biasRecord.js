/**
 * The desk's bias record, per currency (owner 2026-11-29: the site is a macro / directional-bias terminal, so the bias needs its own
 * record beside it). For every saved book and every currency with a non-zero bias: did the currency strengthen (bias > 0) or weaken
 * (bias < 0) over the next 1, 5 and 20 sessions? Currency strength is read from the seven USD pairs (log moves in dollars, so the dollar itself is 0),
 * from the price at publication when the run stored one (pricesAtPublication, from 2026-11-29), else from the NEXT session's open, so no
 * call is scored on moves before it was issued. Descriptive: no skill is claimed below 20 calls per cell. Pure. Tested in js/biasRecord.test.mjs.
 */
export const CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'NZD', 'CAD', 'CHF'];
const PAIRS = { EUR: ['EURUSD', 1], GBP: ['GBPUSD', 1], AUD: ['AUDUSD', 1], NZD: ['NZDUSD', 1], JPY: ['USDJPY', -1], CAD: ['USDCAD', -1], CHF: ['USDCHF', -1] };
export const HORIZONS = [1, 5, 20];

/** log strength of each currency against the other seven, from a { pair: price } map; null when a pair is missing */
export function strengths(px) {
  const out = { USD: 0 };   // every value is in dollars, so the dollar is 0; until 2026-12-25 it was minus the mean of the others, which counted its move twice
  for (const [c, [p, s]] of Object.entries(PAIRS)) { const v = Number(px?.[p]); if (!(v > 0)) return null; out[c] = s * Math.log(v); }
  // against the basket: each minus the mean of all eight
  const m = CCYS.reduce((a, c) => a + out[c], 0) / 8;
  return Object.fromEntries(CCYS.map(c => [c, out[c] - m]));
}

/**
 * days: [{ date, biases: { USD: 2, ... }, open: { EURUSD: ..., ... }, atPublication: { EURUSD: ... } | null }] sorted by date (one per session).
 * Every cell also counts `usd`: how many of the SAME calls a reader who never looked and always backed the dollar (dollar up, every other currency down) would have
 * got right (owner, 2026-12-25). Without it a record made in one dollar trend reads as skill.
 * Returns { byCcy: { USD: { h1: { n, hits, rate }, h5, h20 } }, all: { h1, h5, h20 }, days, from, to, startNote }.
 */
export function biasRecord(days) {
  const weekend = d => [0, 6].includes(new Date(`${d.date}T12:00:00Z`).getUTCDay());   // a weekend run is not a session: it has no opens, and it moved every horizon by a day
  const sorted = [...days].filter(d => d?.date && !weekend(d)).sort((a, b) => a.date.localeCompare(b.date));
  const opens = sorted.map(d => strengths(d.open));
  const cell = () => ({ n: 0, hits: 0, usd: 0, rate: null });
  const byCcy = Object.fromEntries(CCYS.map(c => [c, Object.fromEntries(HORIZONS.map(h => [`h${h}`, cell()]))]));
  const all = Object.fromEntries(HORIZONS.map(h => [`h${h}`, cell()]));
  let fromPub = 0, fromNext = 0;
  sorted.forEach((d, i) => {
    const pub = d.atPublication ? strengths(d.atPublication) : null;
    const start = pub ?? opens[i + 1], si = pub ? i : i + 1;
    if (!start) return;
    pub ? fromPub++ : fromNext++;
    for (const h of HORIZONS) {
      const end = opens[si + h];
      if (!end) continue;
      for (const c of CCYS) {
        const b = Number(d.biases?.[c]);
        if (!b) continue;
        const mv = end[c] - start[c], hit = Math.sign(mv) === Math.sign(b), usd = Math.sign(mv) === (c === 'USD' ? 1 : -1);
        for (const x of [byCcy[c][`h${h}`], all[`h${h}`]]) { x.n++; if (hit) x.hits++; if (usd) x.usd++; }
      }
    }
  });
  for (const x of [...Object.values(byCcy).flatMap(v => Object.values(v)), ...Object.values(all)]) x.rate = x.n ? x.hits / x.n : null;
  return { byCcy, all, days: sorted.length, from: sorted[0]?.date ?? null, to: sorted.at(-1)?.date ?? null,
    startNote: `${fromPub} day${fromPub === 1 ? '' : 's'} scored from the price at publication, ${fromNext} from the next session's open (no move before the call is counted)` };
}

/** The same calls answered "back the dollar" every time, beside the desk's own count; '' when the record carries no such count. */
export function dollarWord(cell, h) {
  if (!cell?.n || !Number.isFinite(cell.usd)) return '';
  const p = Math.round(cell.usd / cell.n * 100), d = cell.hits - cell.usd;
  return `${cell.usd} of ${cell.n} (${p}%) at ${h} session${h === 1 ? '' : 's'}, ${d > 0 ? `${d} fewer than the desk` : d < 0 ? `${-d} more than the desk` : 'the same as the desk'}`;
}

/** "right 9 of 16 (56%) at 5 sessions: too few to call" — the record in one plain phrase */
export function recordWord(cell, h) {
  if (!cell?.n) return `no scored call at ${h} session${h === 1 ? '' : 's'} yet`;
  const pct = Math.round(cell.rate * 100);
  // calls h sessions apart overlap: a daily bias held through a trend scores the same move h times, so the count that matters is ~n / h
  const eff = Math.floor(cell.n / h);
  // 95% Wilson interval on the effective count: "better than a coin" only when its lower end clears 50%
  const z = 1.96, p = cell.rate, d = 1 + z * z / eff, mid = (p + z * z / (2 * eff)) / d, half = (z * Math.sqrt(p * (1 - p) / eff + z * z / (4 * eff * eff))) / d;
  const verdict = eff < 20 ? `too few to call (${h > 1 ? `about ${eff} independent` : `${cell.n}`}; 20 needed)` : mid - half > 0.5 ? 'better than a coin' : mid + half < 0.5 ? 'worse than a coin' : 'not distinguishable from a coin toss';
  return `right ${cell.hits} of ${cell.n} (${pct}%) at ${h} session${h === 1 ? '' : 's'}: ${verdict}`;
}
