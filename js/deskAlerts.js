/**
 * Desk alerts across the new data (owner, 2026-11-04, build list item 6): one Telegram message per STATE CHANGE,
 * deduped and rate-limited, with the state kept in KV so a restart never resends.
 *
 * Each check reduces a board to a set of keyed states. An alert fires when a key moves INTO an alerting state it
 * was not in at the last check:
 *   stress:overall           world stress overall colour changes (calm / watch / stress), either way
 *   skew:<mkt>               options-skew 1m risk reversal at a 1-year percentile extreme (<= 5 or >= 95), once the
 *                            market has >= 20 days of history (js/optionsSkew.js rrPct is null before that)
 *   skewslope:<mkt>          1-week minus 1-month ATM vol >= 1 vol point (js/optionsSkew.js `event`): near-term vol bid
 *   fair:<area>              real effective rate newly beyond +/-10% of its 20-year average
 *   carry:<pair>             carry-to-vol ratio of a top-carry pair (top 5 by |ratio| five days ago, |ratio| >= 0.3)
 *                            has fallen by half or more in 5 days
 *   cli:<area>               OECD leading-indicator phase change (expansion / slowdown / contraction / recovery)
 *   drift:<bank>             speaker drift (js/cbSpeeches.js) newly "big": |drift| >= 0.25 against the last statement
 *   chainz:<link>            a chain link newly diverging (js/chainStats.js, /api/chain-stats): the downstream end's move is
 *                            |z| >= 2.5 residual SDs from what the upstream move and the rolling beta imply. Describes a
 *                            link that is unusual today; it is not a forecast and never an impact.
 * A key seen for the first time is recorded silently (a deploy must not flood the channel). Returning to normal is
 * recorded and logged but not sent, except for world stress, whose every colour change is news.
 *
 * Rate limits: the same key at most once per `minGapH` hours (a value flickering across a line does not ping each
 * time), and at most `maxPerHour` messages in any hour. The gap is on the ALERT, never on the truth (2026-12-25: world stress was
 * last announced "calm" on 2 Dec while the board said "stress" until 12 Dec):
 *   a state WORSE than the last one sent goes out at once, whatever the gap;
 *   any other held state is remembered (`owed`) and goes out when the gap or the hourly cap allows, if it still stands.
 * Chain links that diverge in the same check are one event seen from several ends, so they are one message.
 *
 * Context, never a signal: every message says so.
 *
 * Pure: no fetch, no KV, no clock (pass `now`). Tested in js/deskAlerts.test.mjs.
 */
export const ALERT_DEFAULTS = { minGapH: 6, maxPerHour: 6, skewLo: 5, skewHi: 95, skewMinHistory: 20, fairBand: 10, carryTop: 5, carryMinRatio: 0.3, carryDropFrac: 0.5, carryDays: 5, chainZ: 2.5, keepLog: 300 };

const r2 = x => (Number.isFinite(x) ? +x.toFixed(2) : null);
// the expiry a skew row really comes from (js/optionsSkew.js tenorKey)
const tn = r => ({ '1w': '1-week', '3m': '3-month' }[r.tenor] ?? '1-month');

/** Board payloads → { key: { state, alert (bool: is this an alerting state), text, data } }. Missing boards contribute nothing. */
export function readStates({ stress, skew, fair, carry, cli, drift, chainstats, health, core, jobs } = {}, carryHist = {}, o = ALERT_DEFAULTS) {
  const out = {};
  if (stress?.overall) {
    const reds = (stress.tiles ?? []).filter(t => t.level !== 'ok').map(t => `${t.label} ${t.level}`).join(', ');
    out['stress:overall'] = { state: stress.overall, alert: true, text: `World stress is now <b>${stress.overall}</b>${reds ? ` (${reds})` : ''}`, data: { score: stress.score ?? null } };
  }
  for (const r of skew?.rows ?? []) {
    if ((r.history ?? 0) >= o.skewMinHistory && Number.isFinite(r.rrPct)) {
      const st = r.rrPct >= o.skewHi ? 'high' : r.rrPct <= o.skewLo ? 'low' : 'normal';
      out[`skew:${r.id}`] = { state: st, alert: st !== 'normal', data: { rr: r.rr, rrPct: r.rrPct, pairRr: r.pairRr },
        text: st === 'normal' ? `${r.pair ?? r.id} ${tn(r)} risk reversal is back inside its usual range (percentile ${r.rrPct} of a year)` : `${r.pair ?? r.id} ${tn(r)} risk reversal (call vol minus put vol) at its <b>${r.rrPct}th percentile</b> of a year (${(r.pairRr ?? r.rr) > 0 ? '+' : ''}${r.pairRr ?? r.rr} vol): ${r.lean || (st === 'high' ? 'upside protection unusually dear' : 'downside protection unusually dear')}` };
    }
    if (r.slope != null) {
      const st = r.event ? 'event' : 'normal';
      out[`skewslope:${r.id}`] = { state: st, alert: st === 'event', data: { slope: r.slope }, text: st === 'normal' ? `${r.pair ?? r.id} 1-week vol is no longer well above 1-month (${r.slope} points): no near-term event stands out` : `${r.pair ?? r.id} 1-week vol is ${r.slope} points over 1-month: <b>a near-term event is priced</b>` };
    }
  }
  for (const r of fair?.rows ?? []) {
    if (!Number.isFinite(r.devPct)) continue;
    const st = r.devPct >= o.fairBand ? 'over' : r.devPct <= -o.fairBand ? 'under' : 'inside';
    out[`fair:${r.area}`] = { state: st, alert: st !== 'inside', data: { devPct: r.devPct, period: r.period },
      text: st === 'inside' ? `${r.name ?? r.area} (${r.ccy}) real effective rate is back within ${o.fairBand}% of its 20-year average (${r.devPct > 0 ? '+' : ''}${r.devPct}%, ${r.period})` : `${r.name ?? r.area} (${r.ccy}) real effective rate is <b>${r.devPct > 0 ? '+' : ''}${r.devPct}%</b> from its 20-year average (${r.period}): ${st === 'over' ? 'dear' : 'cheap'} in real terms, a slow anchor` };
  }
  for (const r of carry?.rows ?? []) {
    const h = carryHist[r.pair] ?? [], then = h.length > o.carryDays ? h.at(-1 - o.carryDays) : null;
    if (!then || !then.top) continue;
    const was = Math.abs(then.ratio), now = Math.abs(r.ratio ?? 0);
    if (!(was >= o.carryMinRatio)) continue;
    const st = now <= was * (1 - o.carryDropFrac) ? 'collapsed' : 'ok';
    out[`carry:${r.pair}`] = { state: st, alert: st === 'collapsed', data: { ratio: r.ratio, was: then.ratio, since: then.date },
      text: st === 'ok' ? `${r.pair} carry-to-vol is no longer down by half in ${o.carryDays} days (${r2(was)} on ${then.date}, ${r2(now)} now)` : `${r.pair} carry-to-vol has <b>collapsed</b>: ${r2(was)} on ${then.date} to ${r2(now)} now (carry ${r.carry}%, vol ${r.vol}%). Carry trades unwind together in risk-off` };
  }
  for (const r of cli?.rows ?? []) {
    if (!r.phase) continue;
    out[`cli:${r.area}`] = { state: r.phase, alert: true, data: { cli: r.cli, chg3m: r.chg3m, period: r.period },
      text: `${r.name ?? r.area} leading indicator moved into <b>${r.phase}</b> (${r.cli}, ${r.chg3m > 0 ? '+' : ''}${r.chg3m} over 3 months, ${r.period})` };
  }
  for (const b of Object.values(drift?.banks ?? {})) {
    // no speech since a newer statement: the bank is back to "in line", so an older hawkish / dovish state is cleared (site review 2026-12-28: BoC and RBA stood as
    // "more dovish than its statement" from November while the statements board said "no speeches since the statement")
    if (b.drift == null) { if (b.bank) out[`drift:${b.bank}`] = { state: 'inline', alert: false, data: { drift: null, speeches: 0 }, text: `${b.bank} has had no speeches since its ${b.statement?.date ?? 'last'} statement` }; continue; }
    const st = b.big ? (b.drift > 0 ? 'hawkish' : 'dovish') : 'inline';
    out[`drift:${b.bank}`] = { state: st, alert: st !== 'inline', data: { drift: b.drift, speeches: b.speeches },
      text: st === 'inline' ? `${b.bank} speakers are back close to its last statement (drift ${b.drift > 0 ? '+' : ''}${b.drift})` : `${b.bank} speakers sound <b>${b.label}</b> than its last statement: drift ${b.drift > 0 ? '+' : ''}${b.drift} over ${b.speeches} speech${b.speeches === 1 ? '' : 'es'} (statement ${b.statement?.score ?? '?'} on ${b.statement?.date ?? '?'})${b.latest?.[0] ? `; latest ${b.latest[0].speaker ?? '?'} ${b.latest[0].score}` : ''}` };
  }
  for (const [id, l] of Object.entries(chainstats?.links ?? {})) {
    if (!l?.ok || !Number.isFinite(l.z)) continue;
    const st = Math.abs(l.z) >= (o.chainZ ?? 2.5) ? (l.z > 0 ? 'above' : 'below') : 'normal';
    out[`chainz:${id}`] = { state: st, alert: st !== 'normal', data: { z: l.z, win: l.zWin, corr60: l.corr?.[60]?.now ?? null },
      text: st === 'normal' ? `Chain link <b>${l.short ?? id}</b> is back inside its usual range (z ${l.z} over ${l.zWin} days)` : `Chain link <b>${l.short ?? id}</b> diverging: ${l.line ?? `z ${l.z} over ${l.zWin} days`}` };
  }
  // Data feeds that stop (review 2026-11-28: CPI for five economies, ISM and others died silently and were shown as current for months).
  // /api/data-health grades each feed against its own cadence; fresh and lagging count as live (a late print is not an alert), stale and dead
  // as stopped. Only the change from live to stopped is sent; a feed already stopped at first sight is recorded quietly (evaluate's baseline),
  // and one that comes back is logged, not sent. Unknown and snapshot rows are left out: they have no cadence to miss.
  for (const r of health?.rows ?? []) {
    if (r?.kind !== 'feed' || !['fresh', 'lagging', 'stale', 'dead'].includes(r.state)) continue;
    const stopped = r.state === 'stale' || r.state === 'dead';
    out[`feed:${r.id}`] = { state: stopped ? 'stopped' : 'live', alert: stopped, data: { last: r.last ?? null, ageDays: r.ageDays ?? null },
      text: !stopped ? `Data feed is updating again: <b>${r.label ?? r.id}</b>, last ${r.last ? String(r.last).slice(0, 10) : 'unknown'}` : `Data feed stopped: <b>${r.label ?? r.id}</b>, last ${r.last ? String(r.last).slice(0, 10) : 'unknown'}${r.why ? `. ${r.why}` : ''}` };
  }
  // CORE BRAIN quality (2026-12-04, /api/core/quality): a core dataset that withholds a value (its quant check failed: an impossible number, a units
  // fault, a dead series). A warn is not an alert (a late print, a big real move); a fail is, because readers of that item now get nothing.
  // THE PROGRAMMES' LAPTOP JOBS (2026-12-24): three podcast runs failed on 22 and 23 Dec and only a quiet amber recorded it (a broadcast is not a data job, so it never fails the
  // dataset). The state carries the failed run, so every new failure is its own message.
  for (const j of jobs?.data?.jobs ?? []) {
    if (!/^(Helix|Jarvis) /.test(j.name)) continue;
    const bad = j.status === 'warn' || j.status === 'fail';
    out[`job:${j.name}`] = { state: bad ? `failed (${String(j.prevSlot ?? j.last ?? '').slice(0, 16).replace('T', ' ')} UTC)` : 'ok', alert: bad, data: { result: j.result ?? null },
      text: !bad ? `<b>${j.name}</b> ran properly again on the laptop` : `<b>${j.name}</b> did not run properly on the laptop: ${j.why ?? 'no reason given'}` };
  }
  for (const [ds, q] of Object.entries(core?.datasets ?? {})) {
    if (!q?.status) continue;
    const fails = (q.issues ?? []).filter(x => x.status === 'fail');
    const withheld = q.status === 'fail';
    out[`core:${ds}`] = { state: withheld ? 'withheld' : 'ok', alert: withheld, data: { fails: fails.length },
      text: !withheld ? `Core data <b>${ds}</b> no longer withholds any value` : `Core data <b>${ds}</b> withholds ${fails.length || 'a'} value${fails.length === 1 ? '' : 's'}${fails[0] ? `: ${fails[0].key ? `${fails[0].key}: ` : ''}${fails[0].why ?? ''}` : ''}` };
  }
  return out;
}

/** Keep one carry-to-vol point per pair per day, with whether the pair was in the top N that day. */
export function updateCarryHist(hist = {}, carry, day, { top = ALERT_DEFAULTS.carryTop, keep = 30 } = {}) {
  if (!carry?.rows?.length || !day) return hist;
  const ranked = [...carry.rows].sort((a, b) => Math.abs(b.ratio ?? 0) - Math.abs(a.ratio ?? 0)), tops = new Set(ranked.slice(0, top).map(r => r.pair));
  const out = { ...hist };
  for (const r of carry.rows) {
    if (!Number.isFinite(r.ratio)) continue;
    const h = [...(out[r.pair] ?? [])], pt = { date: day, ratio: r.ratio, top: tops.has(r.pair) };
    if (h.at(-1)?.date === day) h[h.length - 1] = pt; else h.push(pt);
    out[r.pair] = h.slice(-keep);
  }
  return out;
}

/** How bad a state is, so that "worse" has one meaning: world stress by colour, everything else alerting (1) or not (0). */
const STRESS_RANK = { calm: 0, watch: 1, stress: 2 };
const rankOf = (key, state, alert) => (key === 'stress:overall' ? STRESS_RANK[state] ?? 0 : alert ? 1 : 0);
/** Events of these kinds that go out in the same check share one message (and one place in the hourly cap). */
const GROUPED = new Set(['chainz']);
const kindOf = key => key.split(':')[0];

/**
 * Compare the new states with the stored ones. Returns { state, events } where events are
 * { key, from, to, text, send (bool), held (why not sent, or null), late (true when a held state goes out later) }.
 * `state` = { keys: { key: { state, since, sentAt, told, toldRank, owed } }, sentTimes: [ms] }: told = the last state SENT; owed = the state it left, when
 * the present state was held back and still has to go out.
 */
export function evaluate(prev = {}, states = {}, now, o = ALERT_DEFAULTS) {
  const keys = { ...(prev.keys ?? {}) }, events = [], grouped = new Set();
  // A feed that is no longer graded (retired, or now written by hand) drops out of `states`: its old "stopped" would otherwise stand for ever (2026-12-28: the
  // Today chip read "12 data feeds stopped" for stores the Data status page lists as retired). Only while the health board answered with feeds at all.
  if (Object.keys(states).some(k => k.startsWith('feed:'))) for (const k of Object.keys(keys)) if (k.startsWith('feed:') && !(k in states)) delete keys[k];
  // A programme the laptop no longer lists (renamed or retired) drops out the same way: its last "failed" would otherwise stand for ever with nothing left to clear it
  // (site review 2026-12-29: two podcast runs of 22 and 23 Dec still alerting). Only while the laptop's report lists programmes at all: a silent laptop forgets nothing.
  if (Object.keys(states).some(k => k.startsWith('job:'))) for (const k of Object.keys(keys)) if (k.startsWith('job:') && !(k in states)) delete keys[k];
  let sentTimes = (prev.sentTimes ?? []).filter(t => now - t < 3600e3);
  // the worst first, so that a full hour holds back the lesser ones
  const order = Object.entries(states).map(([key, s]) => ({ key, s, rank: rankOf(key, s.state, s.alert) })).sort((a, b) => b.rank - a.rank);
  for (const { key, s, rank } of order) {
    const old = keys[key], isStress = key === 'stress:overall', wants = isStress || s.alert;
    if (!old) { keys[key] = { state: s.state, since: now, sentAt: null }; continue; }   // first sight: baseline, silent
    const changed = old.state !== s.state;
    if (!changed && (old.owed == null || !wants)) continue;
    const k = keys[key] = { ...old, state: s.state, since: changed ? now : old.since };
    const inGap = old.sentAt && now - old.sentAt < o.minGapH * 3600e3;
    const worse = rank > (old.toldRank ?? (isStress ? rankOf(key, old.state) : old.sentAt ? 1 : 0));   // a record saved before toldRank existed: what it sent was an alert
    const kind = kindOf(key), shares = GROUPED.has(kind) && grouped.has(kind);
    let held = null, owed = null;
    if (!wants) held = 'back to normal (logged, not sent)';
    else if (inGap && !worse && s.state === old.told) held = `already sent (min gap ${o.minGapH} h): this is the state the last note gave`;
    else if (inGap && !worse) { held = `last note on this was ${Math.round((now - old.sentAt) / 60e3)} min ago (min gap ${o.minGapH} h); it goes out then if it still stands`; owed = old.state; }
    else if (!shares && sentTimes.length >= o.maxPerHour) { held = `rate limit: ${o.maxPerHour} sent in the last hour; it goes out later if it still stands`; owed = old.state; }
    if (!changed) { if (held) continue; }                                                 // still waiting: already logged when it was first held
    else if (owed != null) k.owed = owed;
    if (!held || !owed) delete k.owed;
    const from = !held && isStress && old.told && old.told !== s.state ? old.told : changed ? old.state : old.owed;
    if (!held) { k.sentAt = now; k.told = s.state; k.toldRank = rank; if (!shares) sentTimes.push(now); grouped.add(kind); }
    events.push({ key, from, to: s.state, text: (isStress && rank < rankOf(key, from) ? s.text?.replace('World stress is now', 'World stress has eased to') : s.text) ?? `${key}: ${old.state} -> ${s.state}`, data: s.data ?? null, send: !held, held, ...(changed ? {} : { late: true }), at: new Date(now).toISOString() });
  }
  return { state: { keys, sentTimes }, events };
}

const ICON = { stress: '🌐', skew: '🎯', skewslope: '📅', fair: '⚖️', carry: '💱', cli: '🧭', drift: '🎙', chainz: '⛓' };
/** Telegram HTML for one event. */
export function alertMessage(ev) {
  return `${ICON[kindOf(ev.key)] ?? '🔔'} <b>Desk alert</b> · ${ev.text.replace(/\.$/, '')}.\n<i>was ${ev.from}, now ${ev.to}. Context, not a signal.</i>`;
}
/** The messages for one check's events: one each, except that chain links diverging together are one message. */
export function alertMessages(events = [], { maxLines = 6 } = {}) {
  const send = events.filter(e => e.send), out = [], done = new Set();
  for (const e of send) {
    const kind = kindOf(e.key), same = GROUPED.has(kind) ? send.filter(x => kindOf(x.key) === kind) : [e];
    if (same.length === 1) { out.push(alertMessage(e)); continue; }
    if (done.has(kind)) continue; done.add(kind);
    out.push(`${ICON[kind]} <b>Desk alert</b> · ${same.length} chain links moved out of line in the same check, so read them as one event:\n${same.slice(0, maxLines).map(x => `• ${x.text.replace(/\.$/, '')}`).join('\n')}${same.length > maxLines ? `\n• and ${same.length - maxLines} more` : ''}\n<i>Context, not a signal.</i>`);
  }
  return out;
}

/** Append events to the log, newest first, capped. */
export const appendLog = (log = [], events = [], { keep = ALERT_DEFAULTS.keepLog } = {}) => [...[...events].reverse(), ...(log ?? [])].slice(0, keep);
