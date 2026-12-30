// js/core/techRoom.js: a TECHNICAL ENGINE (js/core/technical.js holds the frame). Question: how much of a normal day is used, and which levels are near?
// Reads the core, no bars and no maths of its own: range-used, session-refs, intraday-levels, the vol forecast, the swing engine's last points, and the two
// tested odds (js/levelReach.js: chance a price is touched by 22:00 London; js/extremeIn.js: chance the day's high or low is already in).
// DESCRIPTION ONLY. A level is never called strong: what a level is adds nothing to its odds (level-p2-identity). Nothing here says it will hold.
import { scenarios } from '../levelReach.js';
import { extremeIn } from '../extremeIn.js';

export const DATASET = 'tech-room', VERSION = 'tech-room-1', NEAR = 3;
export const WORDS = ['inside-normal-day', 'past-normal-day'], SHUT_MIN = 60;      // no odds on a price older than this: the market is shut or on a break
const fin = v => typeof v === 'number' && Number.isFinite(v), pct = v => (fin(v) ? Math.round(v * 100) : null);

/** Every level the core holds for this market, as { price, family, label, intraday } (intraday = formed today). */
export function levelsOf({ refs, conf, swings }, londonMin) {
  const L = [], add = (price, family, label, intraday = false) => { if (fin(price)) L.push({ price, family, label, intraday }); };
  add(refs?.dayOpen, 'open', 'Day open', true);
  if (londonMin >= 360) { add(refs?.asia0006?.high, 'session', 'Asia high', true); add(refs?.asia0006?.low, 'session', 'Asia low', true); }
  if (londonMin >= 720) { add(refs?.london0712?.high, 'session', 'London morning high', true); add(refs?.london0712?.low, 'session', 'London morning low', true); }
  add(refs?.prior?.pdh, 'prior day', 'Yesterday high'); add(refs?.prior?.pdl, 'prior day', 'Yesterday low'); add(refs?.prior?.pdc, 'prior day', 'Yesterday close');
  for (const l of conf?.levels ?? []) if (!/fib/i.test(l.source ?? '')) add(l.price, l.source ?? 'structural', l.source ?? 'structural');      // swing fibs are not levels here (plan, section 4)
  for (const c of swings ?? []) if (c.held && c.size >= 0.5) for (const side of ['high', 'low']) { const s = c.swings.filter(x => x.side === side).at(-1); if (s) add(s.price, 'swing', `Last ${c.size} swing ${side}`, true); }
  return L;
}

export const ENGINE = {
  id: DATASET, version: VERSION, kind: 'core', name: 'Room today',
  question: 'How much of a normal day\'s range is used, is the high or low likely in, and which levels are nearest?',
  words: WORDS, reads: ['range-used', 'session-refs', 'intraday-levels', 'vol-forecast', 'tech-structure'],
  evidence: [{ id: 'level-p2-reach', verdict: 'validated' }, { id: 'extreme-in-probability', verdict: 'validated' }, { id: 'level-p2-identity', verdict: 'null' }],
  falsifier: 'Over many days, levels given a 70% chance of being touched are touched far more or far less often than 70% of the time.',
  windows: { day: 'London day from 00:00', touch: 'from now to 22:00 London' },
  /** inputs: this market's slice { range, refs, conf, sigmaPct, reachPct (the chosen forecast's day, for the touch chances), sigmaWhy, swings }; ctx: { market, price, asOf, londonMin }. */
  read(inputs, { market, price, asOf, ageMin = 0, londonMin }) {
    const { range, refs, conf, sigmaPct, reachPct, sigmaWhy, swings } = inputs ?? {}, used = range?.used, shut = ageMin > SHUT_MIN ? 'the market is shut or on a break (its last price is over an hour old)' : null, day = [range?.open, range?.high, range?.low].every(fin), out = [];
    out.push(fin(used) ? { id: 'range', name: 'Range used', held: true, value: Math.round(used * 100), unit: '% of a normal day', state: used >= 1 ? WORDS[1] : WORDS[0], window: 'today against the forecast median day', asOf: range.at ?? asOf, source: 'range-used' }
      : { id: 'range', name: 'Range used', held: false, value: null, why: range?.why ?? 'no range-used row for this market' });
    const x = !shut && day && fin(price) && sigmaPct > 0 ? extremeIn({ h: Math.floor(londonMin / 60), runHigh: Math.max(range.high, price), runLow: Math.min(range.low, price), close: price }, { instrument: market, open: range.open, sigmaDailyPct: sigmaPct }) : null;
    for (const [id, name, p] of [['highIn', 'Chance today\'s high is in', x?.pHigh], ['lowIn', 'Chance today\'s low is in', x?.pLow]])
      out.push(fin(p) ? { id, name, held: true, value: pct(p), unit: '%', window: 'the hour, the range used and the pullback', asOf, source: 'extreme-in-probability' } : { id, name, held: false, value: null, why: shut ? shut : !(sigmaPct > 0) ? (sigmaWhy ?? 'no forecast for today') : 'no table for this market and hour, or no range yet' });
    const sc = shut ? { ok: false, why: shut } : day && fin(price) ? scenarios({ sym: market, open: range.open, price, high: Math.max(range.high, price), low: Math.min(range.low, price), sigmaDailyPct: reachPct > 0 ? reachPct : sigmaPct, londonMin }, levelsOf({ refs, conf, swings }, londonMin)) : { ok: false, why: 'no range for the day yet' };
    const near = side => (sc.levels ?? []).filter(l => l.eligible && l.side === side).sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist)).slice(0, NEAR)
      .map(l => ({ price: l.price, what: l.label, family: l.family, distanceDays: Math.round(Math.abs(l.dist) * 100) / 100, touchPct: pct(l.p.end) }));
    const above = near('above'), below = near('below');
    out.push(sc.ok && above.length + below.length ? { id: 'levels', name: 'Nearest levels', held: true, value: null, window: 'chance of a touch by 22:00 London', asOf, source: 'session-refs, intraday-levels, tech-structure; js/levelReach.js', above, below }
      : { id: 'levels', name: 'Nearest levels', held: false, value: null, why: shut ? shut : !(sigmaPct > 0) ? (sigmaWhy ?? 'no forecast for today') : sc.why ?? 'no level in reach' });
    const say = l => `${l.what} ${l.price} (${l.touchPct < 1 ? 'under 1' : l.touchPct}% chance of a touch by 22:00)`;
    return { state: fin(used) ? out[0].state : null, components: out, line: fin(used) ? `${Math.round(used * 100)}% of a normal day's range used.${above[0] ? ` Above: ${say(above[0])}.` : ''}${below[0] ? ` Below: ${say(below[0])}.` : ''}` : null };
  },
};
