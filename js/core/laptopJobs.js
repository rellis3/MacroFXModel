// js/core/laptopJobs.js: CORE BRAIN, layer 0. Dataset: THE LAPTOP'S JOBS (every scheduled MacroFX / Helix job: did it run, did it work, is it late,
// and which core stores it feeds).
//
// WHY THIS FILE EXISTS (2026-12-12, owner: "how does this migration ... know [the laptop feeds] are working, if they are still active, have they done
// their job?"). The core judged only the STORES the laptop writes, by write time, and one session behind still read "fresh": IB Gateway refused the
// API on 8-12 Dec, so the central-bank futures, basis, skew, index option chains and rate legs failed every run, and the board still said fresh. The
// OI download wrote its store while its own check said NOT OK, and nothing on the server knew. The laptop now reports its own jobs every 15 minutes
// (scripts/laptop_jobs/report_jobs.py -> KV laptop_jobs_v1: Task Scheduler's last run, exit code, next run and triggers, the jobs' own verdict lines,
// IB Gateway's port). This dataset judges that report; a report that stops arriving is itself the alarm (laptop off or asleep, or the watcher broke).
//
// Pure: no fetch, no clock (now passed in). server.js hands in the stored report and the store write times (kv.writeTimes). Tested in
// js/core/laptopJobs.test.mjs. Reported through /api/core/quality: a fail raises the desk alert (js/deskAlerts.js) like any core dataset.
import { envelope } from './registry.js';
import * as Q from './quality.js';

export const DATASET = 'laptop-jobs', VERSION = 'core-lj-1';
export const KV_KEY = 'laptop_jobs_v1';
export const REPORT_EVERY_MIN = 15;
export const SILENT_WARN_MIN = 40, SILENT_FAIL_MIN = 90;   // the report is every 15 min: 40 = two missed, 90 = the laptop is down
export const BOOT_GRACE_MIN = 20;                          // after a server restart the report may not have arrived yet (the store is the file store)
// Task Scheduler result codes that are not failures
export const RUNNING = 267009, NEVER_RUN = 267011, QUEUED = 267045;

// What each job feeds. data: a core input (a failure fails the dataset); ops: housekeeping or a broadcast (a failure warns). ibkr: needs IB Gateway.
export const JOBS = {
  'Download OI data': { tier: 'data', feeds: ['oi_store', 'oi_history'], what: 'CME options OI (QuikStrike), FX, gold, indices' },
  'Downlaod 2nd oi data package': { tier: 'data', feeds: ['oi_store_cmdty'], what: 'CME options OI, commodities' },
  'download ZQ data': { tier: 'data', feeds: ['zq_path_v1'], what: 'Fed funds futures path' },
  'Rate hike pull': { tier: 'data', feeds: ['mpt_store_v1'], what: 'Atlanta Fed market probability tracker' },
  'MacroFX CB expectations 0630': { tier: 'data', ibkr: true, feeds: ['cb_rate_futures_v1'], what: 'central-bank futures (IBKR)' },
  'MacroFX CB expectations 0730': { tier: 'data', ibkr: true, feeds: ['cb_rate_futures_v1', 'xccy_basis_v1', 'options_skew_v1', 'index_book_ibkr_spx_v1'], what: 'central-bank futures, cross-currency basis, options skew, index option chains (IBKR)' },
  'MacroFX CB expectations 1730': { tier: 'data', ibkr: true, feeds: ['cb_rate_futures_v1', 'xccy_basis_v1', 'options_skew_v1', 'index_book_ibkr_spx_v1'], what: 'central-bank futures, cross-currency basis, options skew, index option chains (IBKR)' },
  'agent run ROE': { tier: 'data', ibkr: true, feeds: ['cb_rate_futures_v1'], what: 'central-bank futures from the scheduler copy (IBKR)' },
  'MacroFX bond futures': { tier: 'data', ibkr: true, feeds: ['bond_fut_m15_v1', 'bond_fut_m5_v1'], what: 'bond futures 15-minute bars (IBKR): US 2/5/10/30-year, Bund, Schatz, Gilt, in the place of the dead OANDA bond CFDs' },
  'MacroFX CogLegs refresh': { tier: 'data', ibkr: true, feeds: ['cog_legs_live_v1'], what: 'rate legs (IBKR futures)' },
  'MacroFX ReleaseReaction live': { tier: 'data', feeds: ['release_layer1_v1'], what: 'release reaction live record' },
  'MacroFX FOP capture': { tier: 'data', ibkr: true, feeds: [], what: 'CME options on futures intraday (IBKR delayed)' },
  'MacroFX FOP minute': { tier: 'ops', ibkr: true, feeds: [], what: 'S&P options expiring today, once a minute through the New York session (IBKR delayed)' },
  'MacroFX FOP minute NQ': { tier: 'ops', ibkr: true, feeds: [], what: 'Nasdaq options expiring today, once a minute through the New York session (IBKR delayed); from 4 January 2027' },
  'MacroFX option size record': { tier: 'ops', feeds: [], what: 'forward record: the S&P option price against the site\'s range forecasts (forge/ES_OPTION_SIZE_FORWARD_PREREG.md); exit 4 = a day was missed' },
  'MacroFX straddle paper': { tier: 'ops', ibkr: true, feeds: [], what: 'paper straddle book on the IBKR paper account (forge/STRADDLE_PAPER_PREREG.md)' },
  'MacroFX noise-area forward': { tier: 'ops', feeds: [], what: 'forward paper record of noise-area momentum on the NAS100 CFD at the OANDA spread (forge/NOISE_AREA_FORWARD_PREREG.md)' },
  // ops, not data: with NinjaTrader closed the job reads its stored files, and says so if they hold nothing new (the server keeps its last bars)
  'MacroFX futures bars': { tier: 'ops', feeds: [], what: 'futures 1-minute bars for the OI Replay futures candles (NinjaTrader to R2 fut_m1/)' },
  'MacroFX FX expiries': { tier: 'data', feeds: [], what: 'FX option expiries' },
  'Jarvis Desk Run': { tier: 'ops', feeds: [], what: 'the desk run trigger' },
  'Jarvis Broadcast': { tier: 'ops', feeds: [], what: 'H.E.L.I.X. morning broadcast' },
  'Jarvis Broadcast Evening': { tier: 'ops', feeds: [], what: 'H.E.L.I.X. evening broadcast' },
  'MacroFX R2 laptop backup': { tier: 'ops', feeds: [], what: 'laptop files backed up to R2' },
  'MacroFX git daily sync': { tier: 'ops', feeds: [], what: 'git sync of the laptop clone' },
};

export const QUALITY = [
  { id: 'reporting', what: 'the laptop reported in the last 40 minutes (every 15)', warn: '40-90 minutes silent', fail: 'over 90 minutes silent: laptop off or asleep, or the watcher stopped' },
  { id: 'exit', what: 'the job’s last run finished with exit 0 (or is running)', warn: 'a housekeeping or broadcast job failed', fail: 'a data job failed' },
  { id: 'on-time', what: 'the job ran within 1.25 of its normal gap + 1 hour', warn: 'late (housekeeping)', fail: 'late (a data job): its store is going stale' },
  { id: 'verdict', what: 'the job’s own verdict line is OK (OI download, central-bank expectations)', warn: 'the job says NOT OK' },
  { id: 'gateway', what: 'IB Gateway listens on port 4002 when IBKR jobs are scheduled', warn: 'port 4002 closed' },
];

const fin = Number.isFinite;
const ms = s => { const t = Date.parse(s ?? ''); return fin(t) ? t : null; };
const hm = min => (min >= 120 ? `${Math.round(min / 60)} h` : `${Math.round(min)} min`);

/** One job's checks. */
export function jobQuality(j, now, writeTimes = {}) {
  const meta = JOBS[j.name] ?? { tier: 'ops', feeds: [] };
  const last = ms(j.last), lastOk = last != null && last <= now + 10 * 60_000;   // a far-future last run (a one-off task's placeholder) is no run
  const scheduled = fin(j.gapH) && j.gapH > 0 && j.enabled !== false;
  const code = j.result, okCode = code === 0 || code === RUNNING || code === QUEUED || j.state === 'Running';
  // a data job that exits non-zero but wrote its stores after it started (the OI download exits 1 when its own compare falls short) is a warning:
  // the store is fresh, the job's own check is what failed
  const wrote = lastOk && (meta.feeds ?? []).some(k => fin(writeTimes[k]) && writeTimes[k] >= last);
  const data = meta.tier === 'data' && !(wrote && !okCode);
  const lateBy = scheduled && lastOk ? (now - last) / 6e4 - (j.gapH * 1.25 * 60 + 60) : null;
  // a missed slot (exact, so it replaces the gap rule when the triggers give one): the scheduler's latest start before now passed over an hour ago and the job has not run since (a weekday-only
  // job is never late at the weekend: its last slot is Friday's)
  const slot = ms(j.prevSlot), missed = lastOk && slot != null && j.state !== 'Running' && last < slot - 5 * 60_000 && now - slot > 60 * 60_000;
  return Q.item([
    !lastOk ? (scheduled ? Q.res('exit', 'warn', 'no run on record') : null)
      : code === NEVER_RUN ? Q.res('exit', 'warn', 'never run')
      : Q.rule('exit', okCode, data ? 'fail' : 'warn', `exit ${code}${code > 0xffff ? ` (0x${Number(code).toString(16).toUpperCase()})` : ''} at ${j.last.slice(0, 16).replace('T', ' ')} UTC${wrote ? ' (it wrote its stores after it started)' : ''}`),
    missed ? Q.res('on-time', data ? 'fail' : 'warn', `missed its ${j.prevSlot.slice(0, 16).replace('T', ' ')} UTC run; last ran ${hm((now - last) / 6e4)} ago`)
      : lateBy == null || slot != null ? null : Q.rule('on-time', lateBy <= 0, data ? 'fail' : 'warn', `last ran ${hm((now - last) / 6e4)} ago; it normally runs every ${hm(j.gapH * 60)}`),
    j.verdict && j.verdict.ok === false ? Q.res('verdict', 'warn', `its own verdict: ${j.verdict.text}`) : null,
  ]);
}

/** The core store from the laptop's report (null when none is held) and the store write times ({ key: ms }). */
export function coreStore(report, { writeTimes = {}, now = Date.now(), uptimeMin = Infinity } = {}) {
  const at = ms(report?.at), silentMin = at != null ? (now - at) / 6e4 : null;
  const items = {};
  items.laptop = Q.item([
    at == null ? Q.res('reporting', uptimeMin < BOOT_GRACE_MIN ? 'warn' : 'fail', uptimeMin < BOOT_GRACE_MIN ? 'no report since the server restarted (expected within 15 min)' : 'no report from the laptop on record')
      : silentMin > SILENT_FAIL_MIN ? Q.res('reporting', 'fail', `the laptop has not reported for ${hm(silentMin)}: off or asleep, or the watcher stopped`)
      : silentMin > SILENT_WARN_MIN ? Q.res('reporting', 'warn', `the laptop has not reported for ${hm(silentMin)}`) : Q.res('reporting', 'pass'),
  ]);
  const jobs = (Array.isArray(report?.jobs) ? report.jobs : []).map(j => {
    const meta = JOBS[j.name] ?? { tier: 'ops', feeds: [], what: null };
    const it = jobQuality(j, now, writeTimes); items[j.name] = it;
    return { name: j.name, what: meta.what ?? null, tier: meta.tier, ibkr: !!meta.ibkr, status: it.status, why: it.issues.map(x => x.why).join('; ') || null,
      last: j.last ?? null, next: j.next ?? null, prevSlot: j.prevSlot ?? null, result: j.result ?? null, gapH: j.gapH ?? null, verdict: j.verdict ?? null,
      feeds: (meta.feeds ?? []).map(k => ({ key: k, lastWrite: fin(writeTimes[k]) ? new Date(writeTimes[k]).toISOString() : null })) };
  });
  const ibkrJobs = jobs.filter(j => j.ibkr), ibkrFailing = ibkrJobs.filter(j => j.status === 'fail');
  const gw = report?.ibGateway ?? null;
  if (report && ibkrJobs.length) items['ib-gateway'] = Q.item([
    gw?.port4002 === false ? Q.res('gateway', 'warn', 'IB Gateway is not listening on port 4002')
      : ibkrFailing.length >= 2 ? Q.res('gateway', 'warn', `IB Gateway listens but ${ibkrFailing.length} IBKR jobs fail: log it in again (it refuses or times out the API)`) : null,
  ]);
  const fails = jobs.filter(j => j.status === 'fail').length, warns = jobs.filter(j => j.status === 'warn').length;
  return envelope(DATASET, {
    quality: Q.summarise(items, { now }), ok: at != null, version: VERSION, builtAt: new Date(now).toISOString(), asOf: report?.at ?? null,
    stale: at == null || silentMin > SILENT_WARN_MIN, staleWhy: at == null ? 'no report from the laptop' : silentMin > SILENT_WARN_MIN ? `last report ${hm(silentMin)} ago` : null,
    sources: [{ id: KV_KEY, label: `the laptop's job report (scripts/laptop_jobs/report_jobs.py, every ${REPORT_EVERY_MIN} min, Task Scheduler + the jobs' own logs)`, asOf: report?.at ?? null }],
    data: { host: report?.host ?? null, reportedAt: report?.at ?? null, silentMin: silentMin == null ? null : Math.round(silentMin), ibGateway: gw,
      counts: { jobs: jobs.length, fail: fails, warn: warns, pass: jobs.length - fails - warns }, jobs },
    notes: ['Read only: the laptop report starts, stops and changes nothing. Data jobs fail the dataset (desk alert); housekeeping and broadcasts warn.'] });
}
